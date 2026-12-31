import { BarChart3, Bell, CalendarDays, Clapperboard, FileText, FlaskConical, HeartPulse, KeyRound, LayoutDashboard, LogOut, Menu, Settings, Users, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { api, useBusca } from "../api";
import { useSessao } from "../sessao";
import { Aviso, Botao, Campo, Modal, cx, useToast } from "../ui";
import { Avatar } from "./comum";

const PAPEL: Record<string, string> = { medica: "Médica", secretaria: "Secretária", equipe: "Equipe clínica" };

export default function LayoutPainel() {
  const { usuario, sair } = useSessao();
  const nav = useNavigate();
  const loc = useLocation();
  const [menu, setMenu] = useState(false);
  const [senha, setSenha] = useState(false);
  const clinico = usuario?.papel !== "secretaria";
  const { dados: alertas, recarregar } = useBusca<unknown[]>(clinico ? "/api/e/alertas" : null);
  const { dados: exames, recarregar: recExames } = useBusca<unknown[]>(clinico ? "/api/e/exames?pendentes=1" : null);
  useEffect(() => { setMenu(false); void recarregar(); void recExames(); }, [loc.pathname, recarregar, recExames]);

  const itens = [
    { to: "/painel", nome: "Visão geral", i: LayoutDashboard, fim: true },
    { to: "/painel/pacientes", nome: "Pacientes", i: Users },
    ...(clinico ? [{ to: "/painel/alertas", nome: "Alertas", i: Bell, n: alertas?.length }] : []),
    { to: "/painel/agenda", nome: "Agenda", i: CalendarDays },
    { to: "/painel/documentos", nome: "Receitas e documentos", i: FileText },
    ...(clinico ? [{ to: "/painel/exames", nome: "Exames recebidos", i: FlaskConical, n: exames?.length }] : []),
    ...(clinico ? [{ to: "/painel/relatorios", nome: "Relatórios", i: BarChart3 }] : []),
    { to: "/painel/videos", nome: "Vídeos do site", i: Clapperboard },
    ...(usuario?.papel === "medica" ? [{ to: "/painel/configuracoes", nome: "Configurações", i: Settings }] : []),
  ];

  const lateral = (
    <>
      <div className="flex items-center gap-2.5 px-3">
        <span className="grid size-9 place-items-center rounded-xl bg-vinho-600 text-white"><HeartPulse className="size-5" /></span>
        <div className="leading-tight"><p className="font-semibold">CardioCuida</p><p className="text-xs text-suave">Painel da equipe</p></div>
      </div>
      <nav className="mt-7 space-y-0.5" aria-label="Painel">
        {itens.map(({ to, nome, i: I, fim, n }) => (
          <NavLink key={to} to={to} end={fim} className={({ isActive }) => cx("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition", isActive ? "bg-white text-vinho-700 shadow-suave" : "text-suave hover:bg-white/60 hover:text-tinta")}>
            <I className="size-[18px]" />
            <span className="flex-1">{nome}</span>
            {!!n && <span className="num grid min-w-6 place-items-center rounded-full bg-magenta px-1.5 text-xs font-bold text-white">{n}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto flex items-center gap-3 rounded-2xl bg-white/70 p-3">
        <Avatar nome={usuario?.nome ?? ""} tamanho="sm" />
        <div className="min-w-0 flex-1 leading-tight"><p className="truncate text-sm font-semibold">{usuario?.nome}</p><p className="text-xs text-suave">{PAPEL[usuario?.papel ?? ""]}</p></div>
        <button onClick={() => setSenha(true)} className="grid size-9 place-items-center rounded-full text-suave hover:bg-creme-escuro hover:text-tinta" aria-label="Trocar senha" title="Trocar senha"><KeyRound className="size-4" /></button>
        <button onClick={async () => { await sair(); nav("/entrar"); }} className="grid size-9 place-items-center rounded-full text-suave hover:bg-creme-escuro hover:text-tinta" aria-label="Sair" title="Sair"><LogOut className="size-4" /></button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-papel lg:grid lg:grid-cols-[272px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-linha bg-creme px-3 py-5 lg:flex">{lateral}</aside>
      <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between border-b border-linha bg-creme/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
        <button onClick={() => setMenu(true)} className="grid size-10 place-items-center rounded-full hover:bg-creme-escuro" aria-label="Abrir menu"><Menu className="size-5" /></button>
        <span className="flex items-center gap-2 font-semibold text-vinho-700"><HeartPulse className="size-5" />CardioCuida</span>
        <Avatar nome={usuario?.nome ?? ""} tamanho="sm" />
      </header>
      {menu && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-aparecer bg-tinta/40" onClick={() => setMenu(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[290px] animate-subir flex-col bg-creme px-3 pb-5 pt-[calc(1.25rem+env(safe-area-inset-top))] shadow-alta">
            <button onClick={() => setMenu(false)} className="absolute right-3 top-[calc(1rem+env(safe-area-inset-top))] grid size-9 place-items-center rounded-full hover:bg-creme-escuro" aria-label="Fechar menu"><X className="size-5" /></button>
            {lateral}
          </aside>
        </div>
      )}
      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-[1240px]"><Outlet /></div>
        <TrocarSenha aberto={senha} onFechar={() => setSenha(false)} />
      </main>
    </div>
  );
}

// Troca da própria senha (médica, secretária e equipe): o acesso inicial chega com senha provisória.
function TrocarSenha({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [conf, setConf] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const toast = useToast();
  const fechar = () => { setAtual(""); setNova(""); setConf(""); setErro(null); onFechar(); };
  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (nova !== conf) return setErro("As duas senhas novas não são iguais.");
    setSalvando(true);
    try { await api.post("/api/e/senha", { atual, nova }); toast("Senha alterada."); fechar(); } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }
  return (
    <Modal aberto={aberto} onFechar={fechar} titulo="Trocar senha">
      <form onSubmit={enviar} className="space-y-4">
        <Campo rotulo="Senha atual" type="password" autoComplete="current-password" value={atual} onChange={(e) => setAtual(e.target.value)} />
        <Campo rotulo="Nova senha" type="password" autoComplete="new-password" value={nova} onChange={(e) => setNova(e.target.value)} ajuda="Pelo menos 8 caracteres, com letras e números." />
        <Campo rotulo="Repita a nova senha" type="password" autoComplete="new-password" value={conf} onChange={(e) => setConf(e.target.value)} />
        {erro && <Aviso tom="perigo">{erro}</Aviso>}
        <Botao type="submit" className="w-full" carregando={salvando}>Salvar nova senha</Botao>
      </form>
    </Modal>
  );
}
