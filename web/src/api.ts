/** Cliente da API e formatação comum. */
import { useCallback, useEffect, useRef, useState } from "react";

export class ErroApi extends Error {
  status: number;
  codigo: string;
  constructor(status: number, codigo: string, msg: string) {
    super(msg);
    this.status = status;
    this.codigo = codigo;
  }
}

async function tratar<T>(r: Response): Promise<T> {
  const tipo = r.headers.get("content-type") ?? "";
  const j = tipo.includes("json") ? await r.json() : null;
  if (!r.ok) {
    if (r.status === 401 && j?.erro === "sem_sessao" && !location.pathname.startsWith("/entrar") && (location.pathname.startsWith("/app") || location.pathname.startsWith("/painel"))) {
      location.href = `/entrar?volta=${encodeURIComponent(location.pathname)}`;
    }
    throw new ErroApi(r.status, j?.erro ?? "erro", j?.mensagem ?? "Não foi possível concluir. Tente de novo.");
  }
  return j as T;
}

export const api = {
  get: <T>(url: string) => fetch(url, { credentials: "same-origin" }).then((r) => tratar<T>(r)),
  enviar: <T>(metodo: "POST" | "PUT" | "PATCH" | "DELETE", url: string, corpo?: unknown) =>
    fetch(url, { method: metodo, credentials: "same-origin", headers: { "content-type": "application/json", "x-cardio": "1" }, body: corpo === undefined ? undefined : JSON.stringify(corpo) }).then((r) => tratar<T>(r)),
  post: <T>(url: string, corpo?: unknown) => api.enviar<T>("POST", url, corpo ?? {}),
  patch: <T>(url: string, corpo?: unknown) => api.enviar<T>("PATCH", url, corpo ?? {}),
  put: <T>(url: string, corpo?: unknown) => api.enviar<T>("PUT", url, corpo ?? {}),
  del: <T>(url: string) => api.enviar<T>("DELETE", url),
  arquivo: <T>(url: string, dados: FormData) => fetch(url, { method: "POST", credentials: "same-origin", headers: { "x-cardio": "1" }, body: dados }).then((r) => tratar<T>(r)),
};

/** Busca com estado (carregando/erro/dados) e recarregar. */
export function useBusca<T>(url: string | null) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(!!url);
  const seq = useRef(0);
  const recarregar = useCallback(async () => {
    if (!url) return;
    const n = ++seq.current;
    setCarregando(true);
    try {
      const d = await api.get<T>(url);
      if (n === seq.current) { setDados(d); setErro(null); }
    } catch (e) {
      if (n === seq.current) setErro((e as Error).message);
    } finally {
      if (n === seq.current) setCarregando(false);
    }
  }, [url]);
  useEffect(() => { void recarregar(); }, [recarregar]);
  return { dados, erro, carregando, recarregar, setDados };
}

// ---------- formatação ----------
const FUSO = "America/Sao_Paulo";
export const dataCurta = (d: string | Date) => new Date(typeof d === "string" && d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: typeof d === "string" && d.length === 10 ? undefined : FUSO });
export const dataLonga = (d: string | Date) => new Date(typeof d === "string" && d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: typeof d === "string" && d.length === 10 ? undefined : FUSO });
export const hora = (d: string | Date) => new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: FUSO }).replace(":", "h");
export const dataHora = (d: string | Date) => `${dataCurta(d)}, ${hora(d)}`;
export const diaSemana = (d: string | Date) => new Date(d).toLocaleDateString("pt-BR", { weekday: "long", timeZone: FUSO });
export const mesAbrev = (d: string | Date) => new Date(d).toLocaleDateString("pt-BR", { month: "short", timeZone: FUSO }).replace(".", "");
export const diaNum = (d: string | Date) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", timeZone: FUSO });
export const num = (v: number | null | undefined, casas = 1) => (v == null ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }));
export const idade = (nasc: string | null | undefined) => {
  if (!nasc) return null;
  const n = new Date(`${nasc}T12:00:00`), h = new Date();
  let a = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) a--;
  return a;
};
export function relativo(d: string | Date | null | undefined): string {
  if (!d) return "nunca";
  const ms = Date.now() - new Date(d).getTime();
  const min = Math.round(ms / 60e3);
  if (min < 2) return "agora";
  if (min < 60) return `há ${min} min`;
  const hojeBr = new Date().toLocaleDateString("pt-BR", { timeZone: FUSO });
  const diaBr = new Date(d).toLocaleDateString("pt-BR", { timeZone: FUSO });
  if (hojeBr === diaBr) return `hoje, ${hora(d)}`;
  const ontem = new Date(Date.now() - 86400e3).toLocaleDateString("pt-BR", { timeZone: FUSO });
  if (ontem === diaBr) return `ontem, ${hora(d)}`;
  const dias = Math.round(ms / 86400e3);
  if (dias < 7) return `há ${dias} dias`;
  return dataCurta(d);
}
export const hojeIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
export const somarDias = (dia: string, n: number) => { const d = new Date(`${dia}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export const PLANO: Record<string, string> = { semestral: "Plano Semestral", anual: "Plano Anual" };
export const MESES_PLANO: Record<string, number> = { semestral: 6, anual: 12 };
export function progressoPlano(plano: string | null | undefined, inicio: string | null | undefined) {
  if (!plano || !inicio) return null;
  const total = MESES_PLANO[plano] ?? 6;
  const dias = (Date.now() - new Date(`${inicio}T12:00:00`).getTime()) / 86400e3;
  const mes = Math.min(total, Math.max(1, Math.floor(dias / 30.4) + 1));
  return { mes, total, pct: Math.min(100, Math.round((dias / (total * 30.4)) * 100)), semana: Math.max(1, Math.floor(dias / 7) + 1) };
}

/** Classe da PA (Diretrizes Brasileiras de Hipertensão 2020). */
export function classePa(pas: number, pad: number) {
  if (pas >= 180 || pad >= 110) return { id: "has3", nome: "Hipertensão estágio 3", tom: "perigo" as const };
  if (pas >= 160 || pad >= 100) return { id: "has2", nome: "Hipertensão estágio 2", tom: "perigo" as const };
  if (pas >= 140 || pad >= 90) return { id: "has1", nome: "Hipertensão estágio 1", tom: "atencao" as const };
  if (pas >= 130 || pad >= 85) return { id: "pre", nome: "Pré-hipertensão", tom: "atencao" as const };
  if (pas >= 120 || pad >= 80) return { id: "normal", nome: "Normal", tom: "ok" as const };
  return { id: "otima", nome: "Ótima", tom: "ok" as const };
}
export const imc = (peso: number | null | undefined, alturaCm: number | null | undefined) => (peso && alturaCm ? peso / (alturaCm / 100) ** 2 : null);
export function classeImc(v: number) {
  if (v < 18.5) return "Abaixo do peso";
  if (v < 25) return "Peso adequado";
  if (v < 30) return "Sobrepeso";
  if (v < 35) return "Obesidade grau I";
  if (v < 40) return "Obesidade grau II";
  return "Obesidade grau III";
}
