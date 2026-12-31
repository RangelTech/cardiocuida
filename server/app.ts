/** Monta a API. Separado do main.ts para os testes subirem a mesma app com banco em memória. */
import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import type { Armazem } from "./arquivos.ts";
import { lerArquivo } from "./arquivos.ts";
import { lerConfig } from "./clinica.ts";
import type { Db } from "./db.ts";
import { conferirSenha, hashSenha, loginCanonico, problemaSenha, sha256, token, uuid } from "./seguranca.ts";
import { registrarEquipe } from "./rotas/equipe.ts";
import { registrarPaciente } from "./rotas/paciente.ts";
import { enviarRedefinicao } from "./email.ts";

export type Papel = "medica" | "secretaria" | "equipe" | "paciente";
export interface Sessao {
  usuarioId: string;
  papel: Papel;
  nome: string;
  pacienteId: string | null;
}
export type Env = { Variables: { sessao: Sessao } };
export type App = Hono<Env>;

export interface Deps {
  db: Db;
  armazem: Armazem;
  producao: boolean;
}

/** Caminhos que podem ser abertos por link temporário (só leitura de arquivo). */
export const DOWNLOAD = /^\/api\/(arquivos\/[A-Za-z0-9-]+|p\/consultas\/[A-Za-z0-9-]+\/ics|p\/exportar)$/;
export const VERSAO_TERMOS = "2026-12-12";
const COOKIE = "cc_sessao";
const SESSAO_DIAS = 30;
const ERROS_ATE_TRAVAR = 5;
const TRAVA_MIN = 15;

type Status = 400 | 401 | 403 | 404 | 409 | 413 | 415 | 422 | 429;
export class ErroApi extends Error {
  status: Status;
  codigo: string;
  constructor(status: Status, codigo: string, msg: string) {
    super(msg);
    this.status = status;
    this.codigo = codigo;
  }
}
export const naoEncontrado = (o = "Registro") => new ErroApi(404, "nao_encontrado", `${o} não encontrado.`);

export async function corpo<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  let j: unknown;
  try { j = await c.req.json(); } catch { throw new ErroApi(400, "json", "Corpo inválido."); }
  const r = schema.safeParse(j);
  if (!r.success) {
    const p = r.error.issues[0];
    throw new ErroApi(422, "validacao", p ? `${p.path.join(".") || "dados"}: ${p.message}` : "Dados inválidos.");
  }
  return r.data;
}

export const ipDe = (c: Context) => (c.req.header("x-forwarded-for") ?? "").split(",")[0]!.trim() || null;

export async function auditar(db: Db, c: Context<Env>, acao: string, alvo: string | null, alvoId: string | null, pacienteId: string | null) {
  const s = c.get("sessao");
  await db.q(`INSERT INTO auditoria (usuario_id, acao, alvo, alvo_id, paciente_id, ip) VALUES ($1,$2,$3,$4,$5,$6)`, [s?.usuarioId ?? null, acao, alvo, alvoId, pacienteId, ipDe(c)]);
}

export async function notificar(db: Db, usuarioId: string | null, titulo: string, corpoTxt: string | null, link: string | null) {
  if (!usuarioId) return;
  await db.q(`INSERT INTO notificacao (id, usuario_id, titulo, corpo, link) VALUES ($1,$2,$3,$4,$5)`, [uuid(), usuarioId, titulo, corpoTxt, link]);
}

// Limite simples por IP para login/esqueci (memória; um contêiner só).
const tentativas = new Map<string, number[]>();
function limitar(chave: string, max: number, janelaMs: number) {
  const agora = Date.now();
  const l = (tentativas.get(chave) ?? []).filter((t) => agora - t < janelaMs);
  if (l.length >= max) throw new ErroApi(429, "muitas_tentativas", "Muitas tentativas. Aguarde alguns minutos.");
  l.push(agora);
  tentativas.set(chave, l);
}

export function criarApp(d: Deps): App {
  const { db, armazem } = d;
  const app = new Hono<Env>();

  app.onError((e, c) => {
    if (e instanceof ErroApi) return c.json({ erro: e.codigo, mensagem: e.message }, e.status);
    console.error(e);
    return c.json({ erro: "interno", mensagem: "Algo deu errado. Tente de novo." }, 500);
  });

  // Cabeçalhos de segurança e proteção de CSRF (mutação exige cabeçalho próprio, que outro site não consegue mandar).
  app.use("/api/*", async (c, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method) && c.req.header("x-cardio") !== "1") {
      return c.json({ erro: "csrf", mensagem: "Requisição recusada." }, 403);
    }
    await next();
    c.header("Cache-Control", "no-store");
    c.header("X-Content-Type-Options", "nosniff");
  });

  // Sessão (se houver).
  app.use("/api/*", async (c, next) => {
    // ?acesso= vale só para baixar arquivo (GET nos caminhos de download): é o link temporário que o app abre no navegador do celular.
    const acessoUrl = c.req.method === "GET" && DOWNLOAD.test(c.req.path) ? c.req.query("acesso") : undefined;
    const t = getCookie(c, COOKIE) ?? c.req.header("authorization")?.replace(/^Bearer /, "") ?? acessoUrl;
    if (t) {
      const s = await db.um<{ usuario_id: string; papel: Papel; nome: string; paciente_id: string | null }>(
        `SELECT u.id AS usuario_id, u.papel, u.nome, p.id AS paciente_id FROM sessao s JOIN usuario u ON u.id = s.usuario_id
           LEFT JOIN paciente p ON p.usuario_id = u.id WHERE s.token_hash = $1 AND s.expira > now() AND u.ativo`,
        [sha256(t)],
      );
      if (s) c.set("sessao", { usuarioId: s.usuario_id, papel: s.papel, nome: s.nome, pacienteId: s.paciente_id });
    }
    await next();
  });

  const abrirSessao = async (c: Context<Env>, usuarioId: string) => {
    const t = token();
    await db.q(`INSERT INTO sessao (token_hash, usuario_id, expira, ip, agente) VALUES ($1,$2, now() + make_interval(days => $3), $4, $5)`, [sha256(t), usuarioId, SESSAO_DIAS, ipDe(c), (c.req.header("user-agent") ?? "").slice(0, 200)]);
    await db.q(`UPDATE usuario SET ultimo_acesso = now() WHERE id = $1`, [usuarioId]);
    setCookie(c, COOKIE, t, { httpOnly: true, sameSite: "Lax", secure: d.producao, path: "/", maxAge: SESSAO_DIAS * 86400 });
  };

  const eu = async (usuarioId: string) =>
    db.um(`SELECT u.id, u.nome, u.papel, u.login, p.id AS paciente_id, p.plano, p.plano_inicio FROM usuario u LEFT JOIN paciente p ON p.usuario_id = u.id WHERE u.id = $1`, [usuarioId]);

  app.get("/api/saude", (c) => c.json({ ok: true }));

  app.get("/api/publico/config", async (c) => {
    const cfg = await lerConfig(db);
    const { limiares: _l, ...pub } = cfg;
    return c.json({ ...pub, demo: process.env.CARDIO_DEMO !== "0" });
  });

  // Vídeos do site (Instagram/YouTube), mais novos primeiro.
  app.get("/api/publico/videos", async (c) => {
    const limite = Math.min(Math.max(Number(c.req.query("limite")) || 60, 1), 60);
    return c.json(await db.q(`SELECT id, plataforma, codigo, url, titulo, descricao FROM video WHERE publicado ORDER BY criado_em DESC LIMIT $1`, [limite]));
  });

  app.post("/api/entrar", async (c) => {
    const b = await corpo(c, z.object({ login: z.string().trim().min(3).max(200), senha: z.string().min(1).max(200) }));
    limitar(`login:${ipDe(c)}`, 20, 10 * 60e3);
    const login = loginCanonico(b.login);
    const u = await db.um<{ id: string; senha_hash: string | null; erros: number; travado_ate: Date | null; ativo: boolean }>(`SELECT id, senha_hash, erros, travado_ate, ativo FROM usuario WHERE login = $1`, [login]);
    const msg = "E-mail, celular ou senha não conferem.";
    if (!u || !u.ativo) {
      await conferirSenha(b.senha, "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="); // tempo parecido
      throw new ErroApi(401, "credenciais", msg);
    }
    if (u.travado_ate && u.travado_ate.getTime() > Date.now()) {
      const min = Math.ceil((u.travado_ate.getTime() - Date.now()) / 60e3);
      throw new ErroApi(429, "travado", `Acesso pausado por segurança. Tente de novo em ${min} min ou use "Esqueci minha senha".`);
    }
    if (!(await conferirSenha(b.senha, u.senha_hash))) {
      const erros = u.erros + 1;
      if (erros >= ERROS_ATE_TRAVAR) {
        await db.q(`UPDATE usuario SET erros = 0, travado_ate = now() + make_interval(mins => $2) WHERE id = $1`, [u.id, TRAVA_MIN]);
        throw new ErroApi(429, "travado", `Muitas tentativas. Acesso pausado por ${TRAVA_MIN} min por segurança.`);
      }
      await db.q(`UPDATE usuario SET erros = $2 WHERE id = $1`, [u.id, erros]);
      throw new ErroApi(401, "credenciais", msg);
    }
    await db.q(`UPDATE usuario SET erros = 0, travado_ate = NULL WHERE id = $1`, [u.id]);
    await abrirSessao(c, u.id);
    await db.q(`INSERT INTO auditoria (usuario_id, acao, ip) VALUES ($1,'entrou',$2)`, [u.id, ipDe(c)]);
    return c.json(await eu(u.id));
  });

  app.post("/api/sair", async (c) => {
    const t = getCookie(c, COOKIE);
    if (t) await db.q(`DELETE FROM sessao WHERE token_hash = $1`, [sha256(t)]);
    deleteCookie(c, COOKIE, { path: "/" });
    return c.json({ ok: true });
  });

  // Link temporário (2 min) para abrir PDF, .ics ou exportação fora do app (navegador do celular não tem o cookie da sessão).
  app.post("/api/link-temporario", async (c) => {
    const s = c.get("sessao");
    if (!s) throw new ErroApi(401, "sem_sessao", "Entre de novo.");
    const b = await corpo(c, z.object({ caminho: z.string().max(200) }));
    if (!DOWNLOAD.test(b.caminho)) throw new ErroApi(422, "caminho", "Esse endereço não pode ser aberto por link.");
    const t = token();
    await db.q(`INSERT INTO sessao (token_hash, usuario_id, expira, ip, agente) VALUES ($1,$2, now() + interval '2 minutes', $3, 'link-temporario')`, [sha256(t), s.usuarioId, ipDe(c)]);
    return c.json({ url: `${b.caminho}?acesso=${t}` });
  });

  app.get("/api/eu", async (c) => {
    const s = c.get("sessao");
    if (!s) return c.json({ usuario: null });
    return c.json({ usuario: await eu(s.usuarioId) });
  });

  // Convite: o paciente cria a senha e aceita os termos.
  app.get("/api/convite/:token", async (c) => {
    const u = await db.um<{ nome: string; login: string | null }>(`SELECT nome, login FROM usuario WHERE convite_token = $1 AND convite_expira > now() AND ativo`, [sha256(c.req.param("token"))]);
    if (!u) throw new ErroApi(404, "convite_invalido", "Convite inválido ou vencido. Peça um novo à equipe da Dra.");
    return c.json({ nome: u.nome.split(" ")[0], login: u.login });
  });

  app.post("/api/convite/:token", async (c) => {
    const b = await corpo(c, z.object({ senha: z.string().max(200), termos: z.literal(true), privacidade: z.literal(true), notificacoes: z.boolean().default(false) }));
    const prob = problemaSenha(b.senha);
    if (prob) throw new ErroApi(422, "senha_fraca", prob);
    const u = await db.um<{ id: string }>(`SELECT id FROM usuario WHERE convite_token = $1 AND convite_expira > now() AND ativo`, [sha256(c.req.param("token"))]);
    if (!u) throw new ErroApi(404, "convite_invalido", "Convite inválido ou vencido. Peça um novo à equipe da Dra.");
    await db.q(`UPDATE usuario SET senha_hash = $2, convite_token = NULL, convite_expira = NULL, erros = 0 WHERE id = $1`, [u.id, await hashSenha(b.senha)]);
    const docs: [string, boolean][] = [["termos", true], ["privacidade", true], ["notificacoes", b.notificacoes]];
    for (const [doc, ok] of docs) if (ok) await db.q(`INSERT INTO consentimento (id, usuario_id, documento, versao, ip) VALUES ($1,$2,$3,$4,$5)`, [uuid(), u.id, doc, VERSAO_TERMOS, ipDe(c)]);
    await abrirSessao(c, u.id);
    return c.json(await eu(u.id));
  });

  app.post("/api/esqueci", async (c) => {
    const b = await corpo(c, z.object({ login: z.string().trim().min(3).max(200) }));
    limitar(`esqueci:${ipDe(c)}`, 5, 15 * 60e3);
    const u = await db.um<{ id: string; nome: string; login: string; email: string | null }>(
      `SELECT u.id, u.nome, u.login, p.email FROM usuario u LEFT JOIN paciente p ON p.usuario_id = u.id WHERE u.login = $1 AND u.ativo`, [loginCanonico(b.login)]);
    if (u) {
      const t = token();
      await db.q(`UPDATE usuario SET redefinir_token = $2, redefinir_expira = now() + interval '1 hour' WHERE id = $1`, [u.id, sha256(t)]);
      // o link usa o endereço que a pessoa abriu (vale para o domínio novo sem configurar nada)
      const origem = new URL(c.req.url).origin.replace(/^http:/, d.producao ? "https:" : "http:");
      const para = u.login.includes("@") ? u.login : u.email;
      if (para) await enviarRedefinicao(para, u.nome, `${origem}/redefinir/${t}`).catch((e) => console.error(`[esqueci] falha ao enviar e-mail: ${(e as Error).message}`));
      else console.log(`[esqueci] ${u.login} sem e-mail cadastrado: a equipe precisa gerar um convite novo`);
    }
    return c.json({ ok: true, mensagem: "Se existir uma conta com esse acesso, enviamos as instruções." });
  });

  app.post("/api/redefinir/:token", async (c) => {
    const b = await corpo(c, z.object({ senha: z.string().max(200) }));
    const prob = problemaSenha(b.senha);
    if (prob) throw new ErroApi(422, "senha_fraca", prob);
    const u = await db.um<{ id: string }>(`SELECT id FROM usuario WHERE redefinir_token = $1 AND redefinir_expira > now()`, [sha256(c.req.param("token"))]);
    if (!u) throw new ErroApi(404, "token_invalido", "Link vencido. Peça outro em \"Esqueci minha senha\".");
    await db.q(`UPDATE usuario SET senha_hash = $2, redefinir_token = NULL, redefinir_expira = NULL, erros = 0, travado_ate = NULL WHERE id = $1`, [u.id, await hashSenha(b.senha)]);
    await db.q(`DELETE FROM sessao WHERE usuario_id = $1`, [u.id]);
    return c.json({ ok: true });
  });

  // Daqui para baixo, tudo exige sessão.
  app.use("/api/p/*", async (c, next) => {
    const s = c.get("sessao");
    if (!s) throw new ErroApi(401, "sem_sessao", "Entre de novo.");
    if (s.papel !== "paciente" || !s.pacienteId) throw new ErroApi(403, "so_paciente", "Área do paciente.");
    await next();
  });
  app.use("/api/e/*", async (c, next) => {
    const s = c.get("sessao");
    if (!s) throw new ErroApi(401, "sem_sessao", "Entre de novo.");
    if (s.papel === "paciente") throw new ErroApi(403, "so_equipe", "Área da equipe.");
    await next();
  });

  // Download de arquivo: o paciente só os dele; a equipe clínica, todos. Toda abertura fica na auditoria.
  app.get("/api/arquivos/:id", async (c) => {
    const s = c.get("sessao");
    if (!s) throw new ErroApi(401, "sem_sessao", "Entre de novo.");
    const id = c.req.param("id");
    const dono = await db.um<{ paciente_id: string; origem: string }>(
      `SELECT paciente_id, 'documento' AS origem FROM documento WHERE arquivo_id = $1 UNION ALL SELECT paciente_id, 'exame' FROM exame WHERE arquivo_id = $1 LIMIT 1`,
      [id],
    );
    if (!dono) throw naoEncontrado("Arquivo");
    if (s.papel === "paciente" && dono.paciente_id !== s.pacienteId) throw naoEncontrado("Arquivo");
    if (s.papel === "secretaria" && dono.origem === "exame") throw new ErroApi(403, "sem_permissao", "Seu perfil não abre exames.");
    const a = await lerArquivo(db, armazem, id);
    if (!a) throw naoEncontrado("Arquivo");
    await auditar(db, c, "abriu_arquivo", dono.origem, id, dono.paciente_id);
    const nomeAscii = a.nome.normalize("NFD").replace(/[^\x20-\x7e]/g, "");
    c.header("Content-Type", a.mime);
    c.header("Content-Disposition", `${c.req.query("baixar") ? "attachment" : "inline"}; filename="${nomeAscii}"; filename*=UTF-8''${encodeURIComponent(a.nome)}`);
    c.header("Cache-Control", "private, no-store");
    return c.body(new Uint8Array(a.dados));
  });

  registrarPaciente(app, d);
  registrarEquipe(app, d);

  app.all("/api/*", (c) => c.json({ erro: "nao_encontrado", mensagem: "Rota não existe." }, 404));
  return app;
}
