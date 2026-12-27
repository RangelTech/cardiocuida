import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { criarApp, type App } from "../server/app.ts";
import { abrirArmazem, tipoReal } from "../server/arquivos.ts";
import { abrirPglite, type Db } from "../server/db.ts";
import { semearDemo } from "../server/demo.ts";
import { migrar } from "../server/esquema.ts";
import { detectarAssinatura, gerarPdf } from "../server/pdf.ts";
import { loginCanonico, problemaSenha } from "../server/seguranca.ts";

let app: App;
let db: Db;
let ip = 0;

/** Cada pedido com IP próprio para não esbarrar no limite de tentativas por IP. */
async function pedir(metodo: string, url: string, opts: { cookie?: string; corpo?: unknown; csrf?: boolean } = {}) {
  const h: Record<string, string> = { "x-forwarded-for": `10.0.0.${++ip % 250}` };
  if (opts.csrf !== false) h["x-cardio"] = "1";
  if (opts.cookie) h.cookie = opts.cookie;
  if (opts.corpo !== undefined) h["content-type"] = "application/json";
  return app.request(url, { method: metodo, headers: h, body: opts.corpo === undefined ? undefined : JSON.stringify(opts.corpo) });
}

async function entrar(login: string, senha: string) {
  const r = await pedir("POST", "/api/entrar", { corpo: { login, senha } });
  expect(r.status).toBe(200);
  return r.headers.get("set-cookie")!.split(";")[0]!;
}

beforeAll(async () => {
  const dir = mkdtempSync(join(tmpdir(), "cardio-teste-"));
  db = await abrirPglite();
  await migrar(db);
  const armazem = abrirArmazem(dir);
  await semearDemo(db, armazem);
  app = criarApp({ db, armazem, producao: false });
}, 120_000);

describe("regras puras", () => {
  it("senha: mínimo 8, letras e números", () => {
    expect(problemaSenha("curta1")).toMatch(/8 caracteres/);
    expect(problemaSenha("12345678")).toMatch(/letras e números/);
    expect(problemaSenha("Paciente2026")).toBeNull();
  });
  it("login canônico: e-mail minúsculo, celular com DDI 55", () => {
    expect(loginCanonico("  Maria@Demo.CardioCuida ")).toBe("maria@demo.cardiocuida");
    expect(loginCanonico("(62) 99133-4128")).toBe("5562991334128");
  });
  it("assinatura: PDF comum não tem, PDF com cadeia ICP-Brasil é detectado", () => {
    expect(detectarAssinatura(gerarPdf([{ texto: "Receita" }])).assinado).toBe(false);
    const icp = detectarAssinatura(gerarPdf([{ texto: "Receita" }], { assinaturaFalsaIcp: true }));
    expect(icp.assinado).toBe(true);
    expect(icp.icp).toBe(true);
  });
  it("tipo do arquivo pelos bytes, não pelo nome", () => {
    expect(tipoReal(Buffer.from("%PDF-1.7\n"))).toBe("application/pdf");
    expect(tipoReal(Buffer.from("<html>oi</html>"))).toBeNull();
  });
});

describe("acesso", () => {
  it("mutação sem o cabeçalho próprio é recusada (CSRF)", async () => {
    const r = await pedir("POST", "/api/entrar", { corpo: { login: "medica@demo.cardiocuida", senha: "Cardio2026" }, csrf: false });
    expect(r.status).toBe(403);
  });
  it("senha errada dá 401 com mensagem que não revela se o login existe", async () => {
    const a = await pedir("POST", "/api/entrar", { corpo: { login: "medica@demo.cardiocuida", senha: "errada123" } });
    const b = await pedir("POST", "/api/entrar", { corpo: { login: "ninguem@demo.cardiocuida", senha: "errada123" } });
    expect(a.status).toBe(401);
    const ja = (await a.json()) as { mensagem: string }, jb = (await b.json()) as { mensagem: string };
    expect(ja.mensagem).toBe(jb.mensagem);
  });
  it("5 senhas erradas seguidas travam o acesso", async () => {
    const corpo = { login: "roberto@demo.cardiocuida", senha: "errada123" };
    const st: number[] = [];
    for (let i = 0; i < 5; i++) st.push((await pedir("POST", "/api/entrar", { corpo })).status);
    expect(st.slice(0, 4).every((s) => s === 401)).toBe(true);
    expect(st[4]).toBe(429);
    const certo = await pedir("POST", "/api/entrar", { corpo: { ...corpo, senha: "Paciente2026" } });
    expect(certo.status).toBe(429);
  });
  it("sem sessão, a API do paciente pede login", async () => {
    const r = await pedir("GET", "/api/p/resumo");
    expect(r.status).toBe(401);
  });
  it("paciente não abre o painel da equipe", async () => {
    const ck = await entrar("maria@demo.cardiocuida", "Paciente2026");
    const r = await pedir("GET", "/api/e/pacientes", { cookie: ck });
    expect([401, 403]).toContain(r.status);
  });
  it("secretária não vê exames nem relatórios clínicos", async () => {
    const ck = await entrar("secretaria@demo.cardiocuida", "Cardio2026");
    expect((await pedir("GET", "/api/e/exames", { cookie: ck })).status).toBe(403);
    expect((await pedir("GET", "/api/e/relatorios", { cookie: ck })).status).toBe(403);
    const v = (await (await pedir("GET", "/api/e/visao", { cookie: ck })).json()) as { restrito?: boolean; alertas?: unknown };
    expect(v.restrito).toBe(true);
    expect(v.alertas).toBeUndefined();
  });
  it("paciente não abre arquivo de outro paciente", async () => {
    const maria = await entrar("maria@demo.cardiocuida", "Paciente2026");
    const docs = (await (await pedir("GET", "/api/p/documentos", { cookie: maria })).json()) as { arquivo_id: string | null }[];
    const arq = docs.find((d) => d.arquivo_id)!.arquivo_id!;
    expect((await pedir("GET", `/api/arquivos/${arq}`, { cookie: maria })).status).toBe(200);
    const sandra = await entrar("sandra@demo.cardiocuida", "Paciente2026");
    expect((await pedir("GET", `/api/arquivos/${arq}`, { cookie: sandra })).status).toBe(404);
  });
});

describe("link temporário (app no celular)", () => {
  it("abre o arquivo pelo link sem cookie, só para caminho de download e só do próprio paciente", async () => {
    const maria = await entrar("maria@demo.cardiocuida", "Paciente2026");
    const docs = (await (await pedir("GET", "/api/p/documentos", { cookie: maria })).json()) as { arquivo_id: string | null }[];
    const arq = docs.find((d) => d.arquivo_id)!.arquivo_id!;
    const r = await pedir("POST", "/api/link-temporario", { cookie: maria, corpo: { caminho: `/api/arquivos/${arq}` } });
    expect(r.status).toBe(200);
    const { url } = (await r.json()) as { url: string };
    expect((await pedir("GET", url)).status).toBe(200);
    const acesso = new URL(url, "http://x").searchParams.get("acesso");
    expect((await pedir("GET", `/api/p/resumo?acesso=${acesso}`)).status).toBe(401);
    expect((await pedir("POST", "/api/link-temporario", { cookie: maria, corpo: { caminho: "/api/p/resumo" } })).status).toBe(422);
    expect((await pedir("POST", "/api/link-temporario", { corpo: { caminho: `/api/arquivos/${arq}` } })).status).toBe(401);
  });
});

describe("pressão e alertas (regras fixas)", () => {
  it("diastólica maior que a sistólica é recusada", async () => {
    const ck = await entrar("maria@demo.cardiocuida", "Paciente2026");
    const r = await pedir("POST", "/api/p/pa", { cookie: ck, corpo: { pas: 80, pad: 120, momento: "manha" } });
    expect(r.status).toBe(422);
  });
  it("pressão urgente avisa o paciente e abre alerta urgente para a médica", async () => {
    const ck = await entrar("maria@demo.cardiocuida", "Paciente2026");
    const r = await pedir("POST", "/api/p/pa", { cookie: ck, corpo: { pas: 186, pad: 114, momento: "sintoma", sintoma: "dor de cabeça" } });
    expect(r.status).toBe(200);
    expect(((await r.json()) as { aviso: string }).aviso).toBe("urgente");
    const med = await entrar("medica@demo.cardiocuida", "Cardio2026");
    const alertas = (await (await pedir("GET", "/api/e/alertas", { cookie: med })).json()) as { regra: string; nome: string; detalhe: string }[];
    const a = alertas.find((x) => x.regra === "pa_urgente" && x.nome.startsWith("Maria") && x.detalhe.includes("186/114"));
    expect(a).toBeTruthy();
    expect(a!.detalhe).toContain("com sintoma");
  });
});

describe("entrega em produção: acessos da equipe", () => {
  it("equipe-inicial.json cria quem falta, recusa senha fraca e o arquivo some", async () => {
    const { criarEquipeInicial } = await import("../server/equipe-inicial.ts");
    const { existsSync, writeFileSync } = await import("node:fs");
    const dir = mkdtempSync(join(tmpdir(), "cardio-equipe-"));
    const arq = join(dir, "equipe-inicial.json");
    writeFileSync(arq, JSON.stringify([{ nome: "Teste Secretária", login: "Nova.Secretaria@Teste.com", papel: "secretaria", senha: "Inicial2026x" }]));
    await criarEquipeInicial(db, dir);
    expect(existsSync(arq)).toBe(false);
    await entrar("nova.secretaria@teste.com", "Inicial2026x");
    writeFileSync(arq, JSON.stringify([{ nome: "Fraca Senha", login: "fraca@teste.com", papel: "secretaria", senha: "12345678" }]));
    await criarEquipeInicial(db, dir);
    expect(existsSync(arq)).toBe(false);
    expect(await db.um(`SELECT id FROM usuario WHERE login = 'fraca@teste.com'`)).toBeFalsy();
  });
  it("equipe troca a própria senha conferindo a atual", async () => {
    const ck = await entrar("nova.secretaria@teste.com", "Inicial2026x");
    expect((await pedir("POST", "/api/e/senha", { cookie: ck, corpo: { atual: "errada123", nova: "Trocada2026" } })).status).toBe(403);
    expect((await pedir("POST", "/api/e/senha", { cookie: ck, corpo: { atual: "Inicial2026x", nova: "curta" } })).status).toBe(422);
    expect((await pedir("POST", "/api/e/senha", { cookie: ck, corpo: { atual: "Inicial2026x", nova: "Trocada2026" } })).status).toBe(200);
    await entrar("nova.secretaria@teste.com", "Trocada2026");
  });
});
