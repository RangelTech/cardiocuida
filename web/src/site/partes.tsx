import { Activity, CalendarDays, Check, FlaskConical, HeartPulse, Home as HomeIc, Menu, Pill, Smartphone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useSessao, destinoDe } from "../sessao";
import { cx } from "../ui";
import { CONSULTORIO, RODAPE, linkWhats } from "./conteudo";

export function Marca({ claro = false, compacto = false }: { claro?: boolean; compacto?: boolean }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-3" aria-label="Dra. Claudinelli Aguilar, início">
      <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl", claro ? "bg-white/15 text-white" : "bg-vinho-600 text-creme")}>
        <HeartPulse className="size-5" strokeWidth={2.2} />
      </span>
      {!compacto && (
        <span className="whitespace-nowrap leading-tight">
          <span className={cx("titulo-serif block text-[17px] font-semibold", claro ? "text-white" : "text-vinho-800")}>Dra. Claudinelli Aguilar</span>
          <span className={cx("block text-[11px] font-medium uppercase tracking-[0.14em]", claro ? "text-white/70" : "text-suave")}>Cardiologia · Nutrologia</span>
        </span>
      )}
    </Link>
  );
}

export const BLOG = "https://blog.claudinelliaguilar.com.br";

const LINKS: { href: string; nome: string; externo?: boolean }[] = [
  { href: "/#sobre", nome: "Sobre" },
  { href: "/#metodo", nome: "Metodologia" },
  { href: "/#planos", nome: "Planos" },
  { href: "/#app", nome: "O app" },
  { href: "/#depoimentos", nome: "Depoimentos" },
  { href: "/videos", nome: "Vídeos" },
  { href: BLOG, nome: "Blog", externo: true },
  { href: "/#duvidas", nome: "Dúvidas" },
];

export function Cabecalho() {
  const [rolou, setRolou] = useState(false);
  const [menu, setMenu] = useState(false);
  const { usuario } = useSessao();
  useEffect(() => {
    const f = () => setRolou(window.scrollY > 24);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  return (
    <header className={cx("fixed inset-x-0 top-0 z-40 transition-all duration-300", rolou || menu ? "border-b border-linha/70 bg-creme/85 py-3 backdrop-blur-xl" : "py-5")}>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Marca />
        <nav className="hidden items-center gap-0.5 xl:flex 2xl:gap-1" aria-label="Seções">
          {LINKS.map((l) => (
            l.externo
              ? <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="whitespace-nowrap rounded-full px-2.5 py-2 text-[15px] font-medium text-tinta/80 transition hover:bg-vinho-50 hover:text-vinho-700 2xl:px-3.5">{l.nome}</a>
              : <Link key={l.href} to={l.href} className="whitespace-nowrap rounded-full px-2.5 py-2 text-[15px] font-medium text-tinta/80 transition hover:bg-vinho-50 hover:text-vinho-700 2xl:px-3.5">{l.nome}</Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 sm:flex">
          <Link to="/o-app" className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] font-semibold text-vinho-700 transition hover:bg-vinho-50 xl:hidden 2xl:inline-flex">
            <Smartphone className="size-4" />Baixar o app
          </Link>
          <Link to={usuario ? destinoDe(usuario) : "/entrar"} className="inline-flex h-10 items-center rounded-full bg-vinho-600 px-5 text-[15px] font-semibold text-white shadow-[0_2px_8px_-2px_rgb(119_9_51/0.45)] transition hover:bg-vinho-700">
            {usuario ? "Minha área" : "Entrar"}
          </Link>
        </div>
        <button className="grid size-11 place-items-center rounded-full text-vinho-800 hover:bg-vinho-50 xl:hidden" onClick={() => setMenu((m) => !m)} aria-label={menu ? "Fechar menu" : "Abrir menu"} aria-expanded={menu}>
          {menu ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>
      {menu && (
        <div className="animate-subir border-t border-linha/70 px-5 pb-6 pt-3 xl:hidden">
          <nav className="flex flex-col" aria-label="Seções">
            {LINKS.map((l) => l.externo
              ? <a key={l.href} href={l.href} target="_blank" rel="noreferrer" onClick={() => setMenu(false)} className="border-b border-linha/60 py-3.5 text-lg font-medium">{l.nome}</a>
              : <Link key={l.href} to={l.href} onClick={() => setMenu(false)} className="border-b border-linha/60 py-3.5 text-lg font-medium">{l.nome}</Link>)}
          </nav>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:hidden">
            <Link to="/o-app" className="flex h-12 items-center justify-center gap-2 rounded-full border border-linha bg-papel font-semibold text-vinho-700"><Smartphone className="size-4" />Baixar o app</Link>
            <Link to={usuario ? destinoDe(usuario) : "/entrar"} className="flex h-12 items-center justify-center rounded-full bg-vinho-600 font-semibold text-white">{usuario ? "Minha área" : "Entrar"}</Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function Rodape() {
  return (
    <footer className="bg-vinho-900 text-white/80">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Marca claro />
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-white/65">Emagrecimento com segurança cardiológica para mulheres 40+ no climatério e menopausa. Cardiologista com +30 anos em Goiânia.</p>
          <p className="mt-4 text-sm font-medium text-white/80">{RODAPE.especialidade} · {RODAPE.registro}</p>
          <p className="text-sm text-white/60">{CONSULTORIO.endereco} · {CONSULTORIO.bairro}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50">Atendimento</p>
          <ul className="mt-4 space-y-2.5 text-[15px]">
            <li><a className="hover:text-white" href={CONSULTORIO.mapa} target="_blank" rel="noreferrer">Como chegar (mapa)</a></li>
            <li><a className="hover:text-white" href={linkWhats()} target="_blank" rel="noreferrer">WhatsApp</a></li>
            <li><a className="hover:text-white" href="https://instagram.com/draclaudinelliaguilar" target="_blank" rel="noreferrer">Instagram</a></li>
            <li><Link className="hover:text-white" to="/videos">Vídeos da Dra.</Link></li>
            <li><a className="hover:text-white" href={BLOG} target="_blank" rel="noreferrer">Blog com artigos</a></li>
            <li><Link className="hover:text-white" to="/#planos">Planos de acompanhamento</Link></li>
            <li><Link className="hover:text-white" to="/o-app">App CardioCuida</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50">Privacidade</p>
          <ul className="mt-4 space-y-2.5 text-[15px]">
            <li><Link className="hover:text-white" to="/privacidade">Política de privacidade</Link></li>
            <li><Link className="hover:text-white" to="/termos">Termos de uso</Link></li>
            <li><Link className="hover:text-white" to="/excluir-conta">Excluir minha conta</Link></li>
            <li><Link className="hover:text-white" to="/suporte">Suporte</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-sm text-white/50 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>{RODAPE.direitos}</p>
          <p>Plataforma CardioCuida desenvolvida por <a href="https://rangeltech.net" className="text-white/70 hover:text-white" target="_blank" rel="noreferrer">Rangel Tech</a></p>
        </div>
      </div>
    </footer>
  );
}

export function BotaoWhats() {
  return (
    <a href={linkWhats()} target="_blank" rel="noreferrer" aria-label="Agendar pelo WhatsApp" className="fixed bottom-5 right-5 z-30 grid size-14 place-items-center rounded-full bg-[#1f9d55] text-white shadow-alta transition hover:scale-105 sm:bottom-8 sm:right-8">
      <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" aria-hidden><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.66-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.43 9.43 0 1 1 8 4.42m8.02-17.45A11.27 11.27 0 0 0 12.05.75 11.33 11.33 0 0 0 2.25 17.7L.75 23.25l5.68-1.49a11.3 11.3 0 0 0 5.61 1.43h.01c6.24 0 11.33-5.08 11.33-11.33 0-3.03-1.18-5.87-3.31-8.01" /></svg>
    </a>
  );
}

/** Celular desenhado em CSS mostrando a tela inicial do app (sem imagem: fica nítido em qualquer tela). */
export function CelularApp({ className }: { className?: string }) {
  return (
    <div className={cx("relative mx-auto w-[290px] rounded-[46px] border-[10px] border-[#1d1418] bg-[#1d1418] shadow-[0_40px_80px_-30px_rgb(58_4_25/0.55)]", className)} aria-hidden>
      <div className="absolute left-1/2 top-2 z-10 h-6 w-24 -translate-x-1/2 rounded-full bg-[#1d1418]" />
      <div className="overflow-hidden rounded-[36px] bg-creme">
        <div className="px-5 pb-3 pt-10">
          <div className="flex items-center gap-2 text-vinho-700"><HeartPulse className="size-4" /><span className="text-[13px] font-bold">CardioCuida</span></div>
          <p className="titulo-serif mt-3 text-[22px] font-semibold leading-tight text-tinta">Olá, Maria Helena</p>
          <p className="text-[11px] text-suave">Plano Anual · mês 6 de 12</p>
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-vinho-600 p-3 text-white">
            <div className="rounded-xl bg-white/15 px-2.5 py-1 text-center leading-none"><p className="text-[9px] font-bold uppercase">dez</p><p className="text-lg font-bold">14</p></div>
            <div><p className="text-[10px] text-white/75">Próxima consulta</p><p className="text-[12px] font-semibold">Segunda, 8h · Retorno</p></div>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-linha bg-papel p-2.5"><p className="text-[10px] text-suave">Pressão</p><p className="num text-lg font-bold">124/80</p><p className="flex items-center gap-1 text-[9px] font-semibold text-ok"><Check className="size-3" />na meta</p></div>
            <div className="rounded-2xl border border-linha bg-papel p-2.5"><p className="text-[10px] text-suave">Peso</p><p className="num text-lg font-bold">82,3 kg</p><p className="text-[9px] font-semibold text-ok">−6,4 kg no plano</p></div>
          </div>
          <div className="mt-2.5 rounded-2xl border border-linha bg-papel p-2.5">
            <div className="flex justify-between text-[11px] font-semibold"><span>Atividades de hoje</span><span className="text-vinho-600">2 de 4</span></div>
            <div className="mt-1.5 h-1.5 rounded-full bg-vinho-50"><div className="h-full w-1/2 rounded-full bg-vinho-600" /></div>
            <svg viewBox="0 0 200 40" className="mt-2 w-full"><path d="M0 30 L20 27 L40 29 L60 22 L80 24 L100 18 L120 19 L140 13 L160 15 L180 9 L200 10" fill="none" stroke="#770933" strokeWidth="2.4" strokeLinecap="round" /><path d="M0 16 H200" stroke="#a5949a" strokeDasharray="4 4" /></svg>
          </div>
        </div>
        <div className="mt-1 grid grid-cols-5 border-t border-linha bg-papel px-2 pb-4 pt-2 text-[9px] text-suave">
          {[{ i: HomeIc, n: "Início", a: true }, { i: Pill, n: "Receitas" }, { i: FlaskConical, n: "Exames" }, { i: Activity, n: "Registros" }, { i: CalendarDays, n: "Atividades" }].map(({ i: I, n, a }) => (
            <div key={n} className={cx("flex flex-col items-center gap-0.5", a && "font-semibold text-vinho-600")}><I className="size-4" />{n}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SeloLoja({ loja }: { loja: "apple" | "google" }) {
  return (
    <span className="inline-flex h-14 items-center gap-3 rounded-2xl bg-tinta px-5 text-white opacity-95" title="Em breve nas lojas">
      {loja === "apple" ? (
        <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" aria-hidden><path d="M16.37 12.48c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.77-3.32-1.8-1.41-.14-2.76.83-3.47.83-.72 0-1.82-.81-2.99-.79-1.54.02-2.96.9-3.75 2.27-1.6 2.78-.41 6.89 1.15 9.14.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.24-.02 2.02-1.12 2.77-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.39-.92-2.41-3.66M14.1 5.73c.63-.77 1.06-1.83.94-2.89-.91.04-2.01.61-2.66 1.37-.58.67-1.09 1.75-.96 2.79 1.02.08 2.05-.52 2.68-1.27" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" className="size-6" aria-hidden><path fill="#34a853" d="M3.6 2.2 13.4 12l-9.8 9.8c-.4-.2-.6-.6-.6-1.1V3.3c0-.5.2-.9.6-1.1" /><path fill="#fbbc04" d="m16.6 15.2-3.2-3.2 3.2-3.2 3.7 2.1c1 .6 1 1.6 0 2.2z" /><path fill="#ea4335" d="M16.6 15.2 13.4 12l-9.8 9.8c.4.2.9.2 1.4-.1z" /><path fill="#4285f4" d="M16.6 8.8 5 2.3c-.5-.3-1-.3-1.4-.1l9.8 9.8z" /></svg>
      )}
      <span className="text-left leading-tight"><span className="block text-[10px] uppercase tracking-wide text-white/70">Em breve na</span><span className="block text-[17px] font-semibold">{loja === "apple" ? "App Store" : "Google Play"}</span></span>
    </span>
  );
}
