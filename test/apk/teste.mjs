// Teste do APK no emulador (CI): controla o WebView do app pelo CDP (adb forward na porta 9222), com toques reais
// (Input.dispatchTouchEvent) e prints pelo adb. Usa a produção (cardio.rangeltech.net) com a conta de demonstração.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const SAIDA = process.env.SAIDA ?? "apk-prints";
mkdirSync(SAIDA, { recursive: true });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const tirar = (n) => writeFileSync(`${SAIDA}/${n}.png`, execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 64e6 }));
/** Espera a tela terminar de carregar e o emulador (sem GPU) terminar de desenhar antes do print. */
async function print(n) {
  const ini = Date.now();
  while (Date.now() - ini < 20000 && (await avaliar("document.body.innerText.includes('Carregando')").catch(() => false))) await espera(300);
  await espera(2500);
  tirar(n);
}
const passos = [];
const ok = (n) => { passos.push(`ok  ${n}`); console.log(`ok  ${n}`); };

// Conecta ao WebView; se a página recarregar no meio (início do app), o socket cai: tenta de novo.
let ws, id = 0; const pend = new Map(); const erros = [];
const env = (method, params = {}, ms = 30000) => new Promise((r, j) => {
  const n = ++id; const t = setTimeout(() => { pend.delete(n); j(new Error(`sem resposta: ${method}`)); }, ms);
  pend.set(n, { r: (v) => { clearTimeout(t); r(v); }, j: (e) => { clearTimeout(t); j(e); } });
  ws.send(JSON.stringify({ id: n, method, params }));
});
const avaliar = async (e) => (await env("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result.value;
async function conectar() {
  let alvo;
  for (let i = 0; i < 30 && !alvo; i++) {
    try { alvo = (await (await fetch("http://127.0.0.1:9222/json/list")).json()).find((t) => t.type === "page"); } catch {}
    if (!alvo) await espera(1000);
  }
  if (!alvo) throw new Error("WebView do app não apareceu no CDP");
  ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onclose = () => { for (const { j } of pend.values()) j(new Error("conexão com o WebView caiu")); pend.clear(); };
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { const { r, j } = pend.get(d.id); pend.delete(d.id); d.error ? j(new Error(d.error.message)) : r(d.result); }
    if (d.method === "Runtime.exceptionThrown") erros.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  };
  await env("Runtime.enable", {}, 8000);
  await avaliar("document.readyState");
}
for (let t = 1; ; t++) {
  try { await conectar(); break; } catch (e) {
    try { ws?.close(); } catch {}
    if (t >= 5) throw e;
    console.log(`reconectando ao WebView (${e.message})`); await espera(2000);
  }
}
const texto = () => avaliar("document.body.innerText");
async function esperaTexto(t, ms = 20000) {
  const ini = Date.now();
  while (Date.now() - ini < ms) { if ((await texto().catch(() => "")).toLowerCase().includes(t.toLowerCase())) return; await espera(300); }
  throw new Error(`não apareceu: ${t}\n---\n${(await texto().catch(() => "")).slice(0, 400)}`);
}
async function tocar(js) {
  const p = await avaliar(`(() => { const e = ${js}; if (!e) return null; e.scrollIntoView({ block: "center", behavior: "instant" }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  if (!p) throw new Error(`não achei: ${js}`);
  await env("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: p.x, y: p.y }] });
  await env("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await espera(600);
}
async function digitar(rotulo, v) {
  await tocar(`[...document.querySelectorAll("label")].find((l) => l.innerText.trim().startsWith(${JSON.stringify(rotulo)}))?.querySelector("input") ?? document.getElementById([...document.querySelectorAll("label")].find((l) => l.innerText.trim().startsWith(${JSON.stringify(rotulo)}))?.htmlFor)`);
  await env("Input.insertText", { text: v });
}
const porTexto = (t) => `[...document.querySelectorAll("a,button")].filter((e) => e.getBoundingClientRect().width > 0).find((e) => e.innerText.trim().toLowerCase().startsWith(${JSON.stringify(t.toLowerCase())}))`;

// 1. Abre direto no login (o app pula o site institucional)
await esperaTexto("Área do paciente");
if (!(await avaliar("location.pathname")).startsWith("/entrar")) throw new Error("app não abriu no login");
await print("01-login"); ok("abre no login");

// 2. Login real contra a produção, pelo HTTP nativo
await digitar("E-mail ou celular", "maria@demo.cardiocuida");
await digitar("Senha", "Paciente2026");
await tocar(`document.querySelector("form button[type=submit]")`);
await esperaTexto("Olá, Maria");
await print("02-inicio"); ok("login e início da paciente");

// 3. Sessão guarda no aparelho: recarrega e continua dentro
await avaliar("location.reload()"); await espera(4000);
await esperaTexto("Olá, Maria");
ok("sessão continua depois de recarregar");

// 4. Abas e dados vindos da API
await tocar(porTexto("Receitas")); await esperaTexto("Abrir PDF");
await print("03-receitas"); ok("receitas");
await tocar(porTexto("Registros")); await esperaTexto("Sua pressão");
await print("04-registros"); ok("registros com gráfico");

// 5. PDF abre fora do app por link temporário
await tocar(porTexto("Receitas")); await esperaTexto("Abrir PDF");
await tocar(porTexto("Abrir PDF")); await espera(6000);
const foco = execFileSync("adb", ["shell", "dumpsys", "activity", "activities"]).toString().match(/mResumedActivity.*|topResumedActivity.*/)?.[0] ?? "";
tirar("05-pdf-no-navegador");
if (/cardiocuida\/\.MainActivity/.test(foco)) throw new Error("PDF não abriu fora do app: " + foco);
ok("PDF abre no navegador do celular");

writeFileSync(`${SAIDA}/resultado.txt`, passos.join("\n") + (erros.length ? `\nerros JS:\n${erros.join("\n")}` : "\nsem erro de JavaScript") + "\n");
if (erros.length) { console.log(erros); process.exit(1); }
ws.close();
