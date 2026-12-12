/**
 * App Android/iOS (Capacitor): as telas vêm dentro do app e a API fica em cardio.rangeltech.net.
 * O HTTP nativo do Capacitor (CapacitorHttp) leva o fetch para fora do WebView e guarda o cookie da sessão no aparelho.
 * Arquivo (PDF, .ics, exportação) abre no navegador do celular por um link temporário de 2 min.
 * No navegador comum nada disto roda.
 */
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

export const NATIVO = Capacitor.isNativePlatform();
export const API_BASE = "https://cardio.rangeltech.net";

/** Abre um caminho de download da API fora do app (navegador do sistema), com link temporário. */
export async function abrirArquivo(caminho: string): Promise<void> {
  const r = await fetch("/api/link-temporario", {
    method: "POST",
    headers: { "content-type": "application/json", "x-cardio": "1" },
    body: JSON.stringify({ caminho }),
  });
  if (!r.ok) throw new Error("Não deu para abrir o arquivo agora.");
  const { url } = (await r.json()) as { url: string };
  await Browser.open({ url: API_BASE + url });
}

export function prepararNativo(): void {
  if (!NATIVO) return;
  document.documentElement.classList.add("nativo");

  // Toda chamada relativa à API vai para o servidor.
  const original = window.fetch.bind(window);
  window.fetch = (entrada: RequestInfo | URL, init?: RequestInit) =>
    original(typeof entrada === "string" && entrada.startsWith("/api") ? API_BASE + entrada : entrada, init);

  // O app abre direto na área do paciente (o site institucional fica para o navegador).
  if (location.pathname === "/" || location.pathname === "/index.html") history.replaceState(null, "", "/app");

  // Links: download da API por link temporário; endereço externo no navegador do sistema.
  document.addEventListener(
    "click",
    (e) => {
      const a = (e.target as Element | null)?.closest?.("a");
      const href = a?.getAttribute("href") ?? "";
      if (href.startsWith("/api/")) {
        e.preventDefault();
        abrirArquivo(href).catch(() => alert("Não deu para abrir o arquivo agora. Confira a internet e tente de novo."));
      } else if (/^https?:\/\//.test(href)) {
        e.preventDefault();
        void Browser.open({ url: href });
      }
    },
    true,
  );

  // Botão voltar do Android: volta na navegação; na tela inicial, sai do app.
  void App.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack && !["/app", "/painel", "/entrar"].includes(location.pathname)) history.back();
    else void App.exitApp();
  });

  // Telas em fundo creme: ícones escuros na barra de status.
  void StatusBar.setStyle({ style: Style.Light }).catch(() => {});
  setTimeout(() => void SplashScreen.hide().catch(() => {}), 300);
}
