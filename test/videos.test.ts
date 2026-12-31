import { beforeAll, describe, expect, it } from "vitest";
import { criarApp, type App } from "../server/app.ts";
import { abrirArmazem } from "../server/arquivos.ts";
import { abrirPglite } from "../server/db.ts";
import { semearDemo } from "../server/demo.ts";
import { migrar } from "../server/esquema.ts";
import { lerLinkVideo } from "../server/videos.ts";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let app: App;
let ip = 0;
async function pedir(metodo: string, url: string, opts: { cookie?: string; corpo?: unknown } = {}) {
  const h: Record<string, string> = { "x-forwarded-for": `10.1.0.${++ip % 250}`, "x-cardio": "1" };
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
  const db = await abrirPglite();
  await migrar(db);
  const armazem = abrirArmazem(mkdtempSync(join(tmpdir(), "cardio-videos-")));
  await semearDemo(db, armazem);
  app = criarApp({ db, armazem, producao: false });
}, 120_000);

describe("link de vídeo", () => {
  it("reconhece Instagram (post, reel, com usuário e parâmetros)", () => {
    expect(lerLinkVideo("https://www.instagram.com/reel/DGx1aB2cD3e/?igsh=abc")).toEqual({ plataforma: "instagram", codigo: "DGx1aB2cD3e", url: "https://www.instagram.com/p/DGx1aB2cD3e/" });
    // carrossel: o link copiado do Instagram vem como /p/ com img_index
    expect(lerLinkVideo("https://www.instagram.com/p/DYxr1sKn0dh/?img_index=1&igsh=xyz")).toEqual({ plataforma: "instagram", codigo: "DYxr1sKn0dh", url: "https://www.instagram.com/p/DYxr1sKn0dh/" });
    expect(lerLinkVideo("https://instagram.com/draclaudinelliaguilar/p/DGx1aB2cD3e/")?.codigo).toBe("DGx1aB2cD3e");
    expect(lerLinkVideo("https://www.instagram.com/reels/DGx1aB2cD3e")?.plataforma).toBe("instagram");
  });
  it("reconhece YouTube (watch, youtu.be, shorts)", () => {
    expect(lerLinkVideo("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")?.codigo).toBe("dQw4w9WgXcQ");
    expect(lerLinkVideo("https://youtu.be/dQw4w9WgXcQ?si=x")?.codigo).toBe("dQw4w9WgXcQ");
    expect(lerLinkVideo("https://youtube.com/shorts/dQw4w9WgXcQ")?.url).toBe("https://www.youtube.com/shorts/dQw4w9WgXcQ");
  });
  it("recusa o que não é vídeo", () => {
    expect(lerLinkVideo("https://www.instagram.com/draclaudinelliaguilar/")).toBeNull();
    expect(lerLinkVideo("https://exemplo.com/reel/abc")).toBeNull();
    expect(lerLinkVideo("não é link")).toBeNull();
  });
});

describe("vídeos do site", () => {
  it("equipe publica, site mostra, ocultar tira do site, repetido é recusado", async () => {
    const sec = await entrar("secretaria@demo.cardiocuida", "Cardio2026");
    expect((await pedir("POST", "/api/e/videos", { cookie: sec, corpo: { url: "https://exemplo.com/x", titulo: "Teste" } })).status).toBe(422);
    const r = await pedir("POST", "/api/e/videos", { cookie: sec, corpo: { url: "https://www.instagram.com/reel/DGx1aB2cD3e/", titulo: "Pressão na menopausa", descricao: "Explicação curta" } });
    expect(r.status).toBe(200);
    const { id } = (await r.json()) as { id: string };
    expect((await pedir("POST", "/api/e/videos", { cookie: sec, corpo: { url: "https://instagram.com/p/DGx1aB2cD3e", titulo: "De novo" } })).status).toBe(409);
    let pub = (await (await pedir("GET", "/api/publico/videos")).json()) as { id: string; titulo: string }[];
    expect(pub.map((v) => v.id)).toContain(id);
    expect((await pedir("PATCH", `/api/e/videos/${id}`, { cookie: sec, corpo: { publicado: false } })).status).toBe(200);
    pub = (await (await pedir("GET", "/api/publico/videos")).json()) as { id: string; titulo: string }[];
    expect(pub.map((v) => v.id)).not.toContain(id);
    expect((await pedir("DELETE", `/api/e/videos/${id}`, { cookie: sec })).status).toBe(200);
  });
  it("paciente e visitante não cadastram", async () => {
    expect((await pedir("POST", "/api/e/videos", { corpo: { url: "https://youtu.be/dQw4w9WgXcQ", titulo: "X" } })).status).toBe(401);
    const maria = await entrar("maria@demo.cardiocuida", "Paciente2026");
    expect((await pedir("POST", "/api/e/videos", { cookie: maria, corpo: { url: "https://youtu.be/dQw4w9WgXcQ", titulo: "X" } })).status).toBe(403);
  });
});
