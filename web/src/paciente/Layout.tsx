import { Activity, Bell, CalendarDays, ChartSpline, FlaskConical, HeartPulse, House, ListChecks, LogOut, Pill, UserRound } from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useEffect } from "react";
import { useBusca } from "../api";
import { useSessao } from "../sessao";
import { cx } from "../ui";

const ABAS: { to: string; nome: string; i: typeof House; fim?: boolean }[] = [
  { to: "/app", nome: "Início", i: House, fim: true },
  { to: "/app/receitas", nome: "Receitas", i: Pill },
  { to: "/app/exames", nome: "Exames", i: FlaskConical },
  { to: "/app/registros", nome: "Registros", i: Activity },
  { to: "/app/atividades", nome: "Atividades", i: ListChecks },
];
const EXTRAS: { to: string; nome: string; i: typeof House; fim?: boolean }[] = [
  { to: "/app/evolucao", nome: "Evolução", i: ChartSpline },
  { to: "/app/consultas", nome: "Consultas", i: CalendarDays },
  { to: "/app/perfil", nome: "Perfil e privacidade", i: UserRound },
];

export default function LayoutPaciente() {
  const { usuario, sair } = useSessao();
  const nav = useNavigate();
  const loc = useLocation();
  const { dados: notif, recarregar } = useBusca<{ lida_em: string | null }[]>("/api/p/notificacoes");
  const naoLidas = notif?.filter((n) => !n.lida_em).length ?? 0;
  useEffect(() => { window.scrollTo({ top: 0 }); void recarregar(); }, [loc.pathname, recarregar]);
  const iniciais = (usuario?.nome ?? "").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("");

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-linha bg-papel px-4 py-6 lg:flex">
        <div className="flex items-center gap-2.5 px-2 text-vinho-700"><span className="grid size-10 place-items-center rounded-xl bg-vinho-600 text-white"><HeartPulse className="size-5" /></span><span className="titulo-serif text-lg font-semibold">CardioCuida</span></div>
        <nav className="mt-8 space-y-1" aria-label="Área do paciente">
          {[...ABAS, ...EXTRAS].map(({ to, nome, i: I, fim }) => (
            <NavLink key={to} to={to} end={fim} className={({ isActive }) => cx("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition", isActive ? "bg-vinho-50 text-vinho-700" : "text-suave hover:bg-creme-escuro hover:text-tinta")}>
              <I className="size-5" />{nome}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto rounded-2xl bg-creme-escuro/70 p-4 text-sm">
          <p className="font-semibold">Dra. Claudinelli Aguilar</p>
          <p className="text-suave">Cardiologia · CRM 6781</p>
        </div>
        <button onClick={async () => { await sair(); nav("/entrar"); }} className="mt-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium text-suave hover:bg-creme-escuro"><LogOut className="size-5" />Sair</button>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-linha/70 bg-creme/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-5">
            <NavLink to="/app" className="flex items-center gap-2 text-vinho-700"><HeartPulse className="size-6" /><span className="text-[17px] font-bold">CardioCuida</span></NavLink>
            <div className="flex items-center gap-1">
              <NavLink to="/app/notificacoes" className="relative grid size-11 place-items-center rounded-full text-tinta hover:bg-creme-escuro" aria-label={`Avisos${naoLidas ? `, ${naoLidas} novos` : ""}`}>
                <Bell className="size-[22px]" />
                {naoLidas > 0 && <span className="absolute right-2 top-2 grid min-w-4 place-items-center rounded-full bg-magenta px-1 text-[10px] font-bold text-white">{naoLidas}</span>}
              </NavLink>
              <NavLink to="/app/perfil" className="grid size-9 place-items-center rounded-full bg-vinho-100 text-sm font-semibold text-vinho-700" aria-label="Perfil">{iniciais}</NavLink>
            </div>
          </div>
        </header>
        <div className="sticky top-0 z-30 hidden items-center justify-end gap-2 border-b border-linha/70 bg-creme/85 px-10 py-3 backdrop-blur-xl lg:flex">
          <NavLink to="/app/notificacoes" className="relative flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-medium hover:bg-creme-escuro">
            <Bell className="size-5" />Avisos
            {naoLidas > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-magenta px-1.5 text-xs font-bold text-white">{naoLidas}</span>}
          </NavLink>
          <NavLink to="/app/perfil" className="flex h-10 items-center gap-2.5 rounded-full pl-1.5 pr-4 hover:bg-creme-escuro"><span className="grid size-8 place-items-center rounded-full bg-vinho-100 text-sm font-semibold text-vinho-700">{iniciais}</span><span className="text-[15px] font-medium">{usuario?.nome.split(" ")[0]}</span></NavLink>
        </div>

        <main className="mx-auto max-w-2xl px-5 pb-32 pt-6 lg:max-w-3xl lg:px-10 lg:pb-16 lg:pt-10">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-linha bg-papel/95 backdrop-blur-xl lg:hidden" aria-label="Abas">
        <div className="mx-auto grid max-w-2xl grid-cols-5 px-1 pt-1.5 seguro-baixo">
          {ABAS.map(({ to, nome, i: I, fim }) => (
            <NavLink key={to} to={to} end={fim} className={({ isActive }) => cx("flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11.5px] font-medium transition", isActive ? "text-vinho-600" : "text-suave")}>
              {({ isActive }) => (
                <>
                  <span className={cx("grid h-8 w-14 place-items-center rounded-full transition", isActive && "bg-vinho-50")}><I className="size-[22px]" strokeWidth={isActive ? 2.3 : 1.9} /></span>
                  {nome}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
