/** Sobe o CardioCuida: API em /api e o site/app (build estático do Vite) no resto, com fallback do SPA. */
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { criarApp } from "./app.ts";
import { abrirArmazem } from "./arquivos.ts";
import { avaliarAusencias, lerConfig } from "./clinica.ts";
import { abrirBanco } from "./db.ts";
import { semearDemo } from "./demo.ts";
import { migrar } from "./esquema.ts";

const dados = resolve(process.env.CARDIO_DADOS ?? "./.dados");
mkdirSync(dados, { recursive: true });
process.env.CARDIO_DADOS = dados;
const producao = process.env.NODE_ENV === "production";

const db = await abrirBanco();
await migrar(db);
const armazem = abrirArmazem(dados);
if (process.env.CARDIO_DEMO !== "0") await semearDemo(db, armazem);

const app = criarApp({ db, armazem, producao });

const web = resolve(process.env.CARDIO_WEB ?? "./dist");
if (existsSync(web)) {
  const indice = readFileSync(join(web, "index.html"), "utf8");
  app.use("/assets/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "public, max-age=31536000, immutable");
  });
  // HTML nunca em cache: depois de um deploy o navegador pega os arquivos novos na hora.
  app.use("/*", async (c, next) => {
    await next();
    if (!c.req.path.startsWith("/assets/") && !c.req.path.startsWith("/api/") && (c.res.headers.get("content-type") ?? "").includes("text/html")) c.header("Cache-Control", "no-cache");
  });
  app.use("/*", serveStatic({ root: web }));
  app.get("*", (c) => c.html(indice));
}

// Rotina: pacientes sem registro há N dias (a cada 30 min).
const rotina = async () => {
  try { await avaliarAusencias(db, (await lerConfig(db)).limiares); } catch (e) { console.error("[rotina]", e); }
};
setInterval(rotina, 30 * 60e3).unref();

const porta = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port: porta, hostname: process.env.HOST ?? "0.0.0.0" }, () => console.log(`[cardiocuida] http://localhost:${porta}`));
