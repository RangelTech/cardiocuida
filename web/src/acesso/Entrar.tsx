import { Eye, EyeOff, Globe, Sparkles } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api, useBusca } from "../api";
import { destinoDe, useSessao, type Usuario } from "../sessao";
import { Aviso, Botao, Campo, IconeInstagram } from "../ui";
import { Moldura } from "./Moldura";

const DEMOS = [
  { rotulo: "Paciente", nome: "Maria Helena", login: "maria@demo.cardiocuida", senha: "Paciente2026" },
  { rotulo: "Médica", nome: "Dra. Claudinelli", login: "medica@demo.cardiocuida", senha: "Cardio2026" },
  { rotulo: "Secretária", nome: "Ana Paula", login: "secretaria@demo.cardiocuida", senha: "Cardio2026" },
];

export default function Entrar() {
  const { usuario, definir } = useSessao();
  const nav = useNavigate();
  const [q] = useSearchParams();
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const { dados: cfg } = useBusca<{ demo: boolean }>("/api/publico/config");

  useEffect(() => {
    if (usuario) nav(q.get("volta") ?? destinoDe(usuario), { replace: true });
  }, [usuario, nav, q]);

  async function entrar(e?: FormEvent, l = login, s = senha) {
    e?.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const u = await api.post<Usuario>("/api/entrar", { login: l, senha: s });
      definir(u);
      const volta = q.get("volta");
      nav(volta && volta.startsWith(u.papel === "paciente" ? "/app" : "/painel") ? volta : destinoDe(u), { replace: true });
    } catch (x) {
      setErro((x as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Moldura titulo="Entrar" subtitulo="Área do paciente da Dra. Claudinelli Aguilar">
      <form onSubmit={entrar} className="space-y-5" noValidate>
        <Campo rotulo="E-mail ou celular" type="text" inputMode="email" autoComplete="username" placeholder="seu@email.com" value={login} onChange={(e) => setLogin(e.target.value)} required />
        <div className="relative">
          <Campo rotulo="Senha" type={ver ? "text" : "password"} autoComplete="current-password" placeholder="Sua senha" value={senha} onChange={(e) => setSenha(e.target.value)} required dica={<Link to="/esqueci" className="font-medium text-vinho-700 hover:underline">Esqueci minha senha</Link>} />
          <button type="button" onClick={() => setVer((v) => !v)} className="absolute bottom-1.5 right-1.5 grid size-9 place-items-center rounded-lg text-suave hover:bg-creme-escuro" aria-label={ver ? "Esconder senha" : "Mostrar senha"}>
            {ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
        {erro && <Aviso tom="perigo">{erro}</Aviso>}
        <Botao type="submit" tamanho="lg" className="w-full" carregando={enviando}>Entrar</Botao>
      </form>
      <p className="mt-6 text-center text-[15px] leading-relaxed text-suave">Primeiro acesso? Use o convite que a Dra. enviou para o seu e-mail ou WhatsApp.</p>

      {cfg?.demo && (
        <div className="mt-8 rounded-2xl border border-dashed border-vinho-200 bg-vinho-50/60 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-vinho-700"><Sparkles className="size-4" />Demonstração: entre com um clique</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {DEMOS.map((d) => (
              <button key={d.login} type="button" onClick={() => { setLogin(d.login); setSenha(d.senha); void entrar(undefined, d.login, d.senha); }} className="rounded-xl border border-linha bg-white px-2 py-2.5 text-center transition hover:border-vinho-300 hover:shadow-suave">
                <span className="block text-[13px] font-semibold text-tinta">{d.rotulo}</span>
                <span className="block truncate text-xs text-suave">{d.nome}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-10 border-t border-linha pt-6">
        <p className="text-center text-sm text-suave">Ainda não é paciente? Conheça os planos e consultas:</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Link to="/" className="flex items-center gap-3 rounded-2xl border border-linha bg-papel p-3.5 transition hover:border-vinho-200">
            <Globe className="size-5 text-vinho-600" /><span className="min-w-0"><span className="block text-sm font-semibold">Site</span><span className="block truncate text-xs text-suave">Planos e método</span></span>
          </Link>
          <a href="https://instagram.com/draclaudinelliaguilar" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl border border-linha bg-papel p-3.5 transition hover:border-vinho-200">
            <IconeInstagram className="size-5 text-vinho-600" /><span className="min-w-0"><span className="block text-sm font-semibold">Instagram</span><span className="block truncate text-xs text-suave">@draclaudinelliaguilar</span></span>
          </a>
        </div>
      </div>
    </Moldura>
  );
}
