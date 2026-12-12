/** Componentes base (no espírito do shadcn, com a identidade da Dra.). */
import clsx from "clsx";
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";

export const cx = clsx;

type Variante = "primario" | "secundario" | "fantasma" | "perigo" | "claro";
const VAR: Record<Variante, string> = {
  primario: "bg-vinho-600 text-white hover:bg-vinho-700 active:bg-vinho-800 shadow-[0_1px_0_rgb(255_255_255/0.15)_inset,0_2px_8px_-2px_rgb(119_9_51/0.45)]",
  secundario: "bg-papel text-tinta border border-linha hover:border-vinho-200 hover:bg-white",
  fantasma: "text-vinho-700 hover:bg-vinho-50",
  perigo: "bg-perigo text-white hover:brightness-110",
  claro: "bg-white/95 text-vinho-800 hover:bg-white",
};

export function Botao({ variante = "primario", tamanho = "md", carregando, icone, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; tamanho?: "sm" | "md" | "lg"; carregando?: boolean; icone?: ReactNode }) {
  return (
    <button
      {...p}
      disabled={p.disabled || carregando}
      className={cx(
        "inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-55 active:scale-[0.98]",
        tamanho === "sm" && "h-9 px-4 text-sm",
        tamanho === "md" && "h-11 px-5 text-[15px]",
        tamanho === "lg" && "h-14 px-7 text-base",
        VAR[variante],
        className,
      )}
    >
      {carregando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icone}
      {children}
    </button>
  );
}

export function Cartao({ className, children, como: Como = "div", ...p }: { className?: string; children: ReactNode; como?: "div" | "section" | "article" } & React.HTMLAttributes<HTMLElement>) {
  return <Como {...p} className={cx("cartao-impressao rounded-cartao border border-linha/80 bg-papel shadow-suave", className)}>{children}</Como>;
}

export function Rotulo({ children, htmlFor, dica }: { children: ReactNode; htmlFor?: string; dica?: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-medium text-tinta">
      <span>{children}</span>
      {dica && <span className="text-xs font-normal text-suave">{dica}</span>}
    </label>
  );
}

const campoBase = "w-full rounded-campo border border-linha bg-white px-4 text-[16px] text-tinta placeholder:text-apagado transition focus:border-vinho-400 focus:outline-none focus:ring-4 focus:ring-vinho-100 disabled:bg-creme-escuro aria-[invalid=true]:border-perigo aria-[invalid=true]:ring-perigo-fundo";

export function Campo({ rotulo, ajuda, erro, className, dica, ...p }: InputHTMLAttributes<HTMLInputElement> & { rotulo?: ReactNode; ajuda?: ReactNode; erro?: string | null; dica?: ReactNode }) {
  const id = useId();
  return (
    <div className={className}>
      {rotulo && <Rotulo htmlFor={p.id ?? id} dica={dica}>{rotulo}</Rotulo>}
      <input id={p.id ?? id} aria-invalid={!!erro} {...p} className={cx(campoBase, "h-12")} />
      {erro ? <p className="mt-1.5 text-sm text-perigo">{erro}</p> : ajuda ? <p className="mt-1.5 text-sm text-suave">{ajuda}</p> : null}
    </div>
  );
}

export function Area({ rotulo, ajuda, className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { rotulo?: ReactNode; ajuda?: ReactNode }) {
  const id = useId();
  return (
    <div className={className}>
      {rotulo && <Rotulo htmlFor={p.id ?? id}>{rotulo}</Rotulo>}
      <textarea id={p.id ?? id} {...p} className={cx(campoBase, "min-h-24 py-3 leading-relaxed")} />
      {ajuda && <p className="mt-1.5 text-sm text-suave">{ajuda}</p>}
    </div>
  );
}

export function Escolha({ rotulo, className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { rotulo?: ReactNode }) {
  const id = useId();
  return (
    <div className={className}>
      {rotulo && <Rotulo htmlFor={p.id ?? id}>{rotulo}</Rotulo>}
      <select id={p.id ?? id} {...p} className={cx(campoBase, "h-12 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 fill=%22none%22 stroke=%22%2376616a%22 stroke-width=%222%22><path d=%22M4 6l4 4 4-4%22/></svg>')] bg-[right_14px_center] bg-no-repeat pr-10")}>
        {children}
      </select>
    </div>
  );
}

type Tom = "neutro" | "marca" | "ok" | "atencao" | "perigo" | "info";
const TONS: Record<Tom, string> = {
  neutro: "bg-creme-escuro text-suave",
  marca: "bg-vinho-50 text-vinho-700",
  ok: "bg-ok-fundo text-ok",
  atencao: "bg-atencao-fundo text-atencao",
  perigo: "bg-perigo-fundo text-perigo",
  info: "bg-[#eaf0f6] text-[#2d5277]",
};
export function Selo({ tom = "neutro", children, className, icone }: { tom?: Tom; children: ReactNode; className?: string; icone?: ReactNode }) {
  return <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", TONS[tom], className)}>{icone}{children}</span>;
}

export function Abas<T extends string>({ valor, opcoes, onChange, className, tamanho = "md" }: { valor: T; opcoes: { id: T; nome: ReactNode }[]; onChange: (v: T) => void; className?: string; tamanho?: "sm" | "md" }) {
  return (
    <div role="tablist" className={cx("inline-flex rounded-full border border-linha bg-creme-escuro/70 p-1", className)}>
      {opcoes.map((o) => (
        <button
          key={o.id}
          role="tab"
          type="button"
          aria-selected={valor === o.id}
          onClick={() => onChange(o.id)}
          className={cx(
            "rounded-full font-medium transition-all duration-200",
            tamanho === "sm" ? "px-3 py-1 text-sm" : "px-4 py-1.5 text-[15px]",
            valor === o.id ? "bg-white text-tinta shadow-suave" : "text-suave hover:text-tinta",
          )}
        >
          {o.nome}
        </button>
      ))}
    </div>
  );
}

export function Pilula({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={ativo} onClick={onClick} className={cx("h-10 rounded-full border px-4 text-sm font-medium transition", ativo ? "border-tinta bg-tinta text-white" : "border-linha bg-papel text-tinta hover:border-vinho-200")}>
      {children}
    </button>
  );
}

export function Vazio({ icone, titulo, texto, acao }: { icone?: ReactNode; titulo: string; texto?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {icone && <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-vinho-50 text-vinho-600">{icone}</div>}
      <p className="font-semibold text-tinta">{titulo}</p>
      {texto && <p className="mt-1 max-w-sm text-sm text-suave">{texto}</p>}
      {acao && <div className="mt-5">{acao}</div>}
    </div>
  );
}

export function Carregando({ texto = "Carregando…", className }: { texto?: string; className?: string }) {
  return (
    <div className={cx("flex items-center justify-center gap-3 py-16 text-suave", className)} role="status">
      <Loader2 className="size-5 animate-spin text-vinho-500" aria-hidden />
      <span className="text-sm">{texto}</span>
    </div>
  );
}

export function Esqueleto({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-xl bg-creme-escuro", className)} />;
}

export function Aviso({ tom = "info", titulo, children, className }: { tom?: "info" | "ok" | "atencao" | "perigo"; titulo?: ReactNode; children?: ReactNode; className?: string }) {
  const Ic = tom === "ok" ? CheckCircle2 : tom === "info" ? Info : AlertTriangle;
  const cor = { info: "border-[#d5e1ec] bg-[#f1f6fa] text-[#2d5277]", ok: "border-[#cfe3d6] bg-ok-fundo text-ok", atencao: "border-[#f1dcb9] bg-atencao-fundo text-atencao", perigo: "border-[#f6c9c2] bg-perigo-fundo text-perigo" }[tom];
  return (
    <div className={cx("flex gap-3 rounded-2xl border p-4", cor, className)} role={tom === "perigo" ? "alert" : undefined}>
      <Ic className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="text-[15px] leading-relaxed text-tinta">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children}
      </div>
    </div>
  );
}

export function Modal({ aberto, onFechar, titulo, children, largura = "max-w-lg", lateral = false }: { aberto: boolean; onFechar: () => void; titulo: ReactNode; children: ReactNode; largura?: string; lateral?: boolean }) {
  useEffect(() => {
    if (!aberto) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    document.addEventListener("keydown", f);
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", f); document.body.style.overflow = o; };
  }, [aberto, onFechar]);
  if (!aberto) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-aparecer items-end justify-center bg-[rgb(43_26_32/0.42)] backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onFechar()} role="dialog" aria-modal="true">
      <div className={cx("flex max-h-[92vh] w-full animate-subir flex-col bg-papel shadow-alta", lateral ? "sm:ml-auto sm:h-full sm:max-h-none sm:max-w-xl sm:rounded-l-modal rounded-t-modal" : cx("rounded-t-modal sm:rounded-modal", largura))}>
        <div className="flex items-center justify-between gap-4 border-b border-linha px-6 py-4">
          <h2 className="text-lg font-semibold">{titulo}</h2>
          <button onClick={onFechar} className="grid size-9 place-items-center rounded-full text-suave hover:bg-creme-escuro" aria-label="Fechar"><X className="size-5" /></button>
        </div>
        <div className="overflow-y-auto px-6 py-5 seguro-baixo">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// ---------- toasts ----------
type Toast = { id: number; texto: string; tom: "ok" | "erro" };
const ToastCtx = createContext<(t: string, tom?: "ok" | "erro") => void>(() => {});
export function ProvedorToast({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Toast[]>([]);
  const mostrar = useCallback((texto: string, tom: "ok" | "erro" = "ok") => {
    const id = Date.now() + Math.random();
    setLista((l) => [...l, { id, texto, tom }]);
    setTimeout(() => setLista((l) => l.filter((x) => x.id !== id)), 3800);
  }, []);
  return (
    <ToastCtx.Provider value={mostrar}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-8" aria-live="polite">
        {lista.map((t) => (
          <div key={t.id} className={cx("pointer-events-auto flex animate-subir items-center gap-2.5 rounded-full px-5 py-3 text-[15px] font-medium text-white shadow-alta", t.tom === "ok" ? "bg-tinta" : "bg-perigo")}>
            {t.tom === "ok" ? <CheckCircle2 className="size-5 text-[#9fd4b3]" /> : <AlertTriangle className="size-5" />}
            {t.texto}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export function Progresso({ valor, max = 100, className, cor = "bg-vinho-600" }: { valor: number; max?: number; className?: string; cor?: string }) {
  const pct = Math.max(0, Math.min(100, (valor / (max || 1)) * 100));
  return (
    <div className={cx("h-2.5 overflow-hidden rounded-full bg-vinho-50", className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cx("h-full rounded-full transition-[width] duration-700 ease-out", cor)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Kpi({ rotulo, valor, detalhe, tom, icone, onClick }: { rotulo: ReactNode; valor: ReactNode; detalhe?: ReactNode; tom?: "atencao" | "perigo" | "ok"; icone?: ReactNode; onClick?: () => void }) {
  const C = onClick ? "button" : "div";
  return (
    <C onClick={onClick} className={cx("cartao-impressao group flex flex-col rounded-cartao border border-linha/80 bg-papel p-5 text-left shadow-suave transition", onClick && "hover:-translate-y-0.5 hover:shadow-alta")}>
      <div className="flex items-start justify-between gap-3 text-sm text-suave">
        <span className="leading-snug">{rotulo}</span>
        {icone && <span className="shrink-0 text-apagado transition group-hover:text-vinho-500">{icone}</span>}
      </div>
      <div className={cx("num mt-2 text-[34px] font-semibold leading-none tracking-tight", tom === "atencao" ? "text-atencao" : tom === "perigo" ? "text-perigo" : tom === "ok" ? "text-ok" : "text-tinta")}>{valor}</div>
      {detalhe && <div className="mt-2 text-sm text-suave">{detalhe}</div>}
    </C>
  );
}

export function Delta({ valor, unidade = "", inverso = true, casas = 1 }: { valor: number | null | undefined; unidade?: string; inverso?: boolean; casas?: number }) {
  if (valor == null || Number.isNaN(valor)) return null;
  const bom = inverso ? valor < 0 : valor > 0;
  const zero = Math.abs(valor) < 0.05;
  return (
    <span className={cx("num text-sm font-semibold", zero ? "text-suave" : bom ? "text-ok" : "text-atencao")}>
      {valor > 0 ? "+" : valor < 0 ? "−" : ""}{Math.abs(valor).toLocaleString("pt-BR", { maximumFractionDigits: casas })}{unidade}
    </span>
  );
}

/** Ícone do Instagram (o Lucide não traz marcas). */
export function IconeInstagram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}
