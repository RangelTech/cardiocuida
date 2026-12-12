import { Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api, useBusca } from "../api";
import { useSessao, type Usuario } from "../sessao";
import { Aviso, Botao, Campo, Carregando, cx } from "../ui";
import { Moldura } from "./Moldura";

function Caixa({ marcado, onChange, children }: { marcado: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className={cx("flex cursor-pointer gap-3 rounded-2xl border p-4 transition", marcado ? "border-vinho-300 bg-vinho-50/60" : "border-linha bg-papel hover:border-vinho-200")}>
      <input type="checkbox" className="peer sr-only" checked={marcado} onChange={(e) => onChange(e.target.checked)} />
      <span className={cx("mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 transition peer-focus-visible:ring-4 peer-focus-visible:ring-vinho-100", marcado ? "border-vinho-600 bg-vinho-600 text-white" : "border-apagado bg-white")}>{marcado && <Check className="size-3.5" strokeWidth={3} />}</span>
      <span className="text-[15px] leading-relaxed">{children}</span>
    </label>
  );
}

const forca = (s: string) => {
  let n = 0;
  if (s.length >= 8) n++;
  if (/[A-Za-zÀ-ú]/.test(s) && /\d/.test(s)) n++;
  if (s.length >= 12 || /[^A-Za-z0-9]/.test(s)) n++;
  return n;
};

export default function Convite() {
  const { token } = useParams();
  const nav = useNavigate();
  const { definir } = useSessao();
  const { dados, erro, carregando } = useBusca<{ nome: string; login: string }>(`/api/convite/${token}`);
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [termos, setTermos] = useState(false);
  const [priv, setPriv] = useState(false);
  const [notif, setNotif] = useState(true);
  const [falha, setFalha] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setFalha(null);
    if (senha !== senha2) return setFalha("As duas senhas não são iguais.");
    if (!termos || !priv) return setFalha("Para usar o app, aceite os termos de uso e a política de privacidade.");
    setEnviando(true);
    try {
      const u = await api.post<Usuario>(`/api/convite/${token}`, { senha, termos, privacidade: priv, notificacoes: notif });
      definir(u);
      nav("/app?bemvindo=1", { replace: true });
    } catch (x) {
      setFalha((x as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  if (carregando) return <Carregando className="min-h-screen" />;
  if (erro || !dados) {
    return (
      <Moldura titulo="Convite indisponível">
        <Aviso tom="atencao">{erro ?? "Convite inválido."}</Aviso>
        <Link to="/entrar" className="mt-6 inline-block font-semibold text-vinho-700">Ir para o login</Link>
      </Moldura>
    );
  }
  const f = forca(senha);
  return (
    <Moldura titulo={`Bem-vinda(o), ${dados.nome}`} subtitulo="Crie sua senha para acessar o CardioCuida, a área do paciente da Dra. Claudinelli.">
      <form onSubmit={enviar} className="space-y-5">
        <Campo rotulo="Seu acesso" value={dados.login} disabled ajuda="É com ele que você vai entrar." />
        <div>
          <Campo rotulo="Crie uma senha" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} ajuda="Pelo menos 8 caracteres, com letras e números." />
          <div className="mt-2 flex gap-1.5" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className={cx("h-1.5 flex-1 rounded-full transition", i < f ? (f === 3 ? "bg-ok" : f === 2 ? "bg-[#7fae8f]" : "bg-atencao") : "bg-creme-escuro")} />)}</div>
        </div>
        <Campo rotulo="Repita a senha" type="password" autoComplete="new-password" value={senha2} onChange={(e) => setSenha2(e.target.value)} />
        <div className="space-y-3 pt-2">
          <Caixa marcado={termos} onChange={setTermos}>Li e aceito os <Link to="/termos" target="_blank" className="font-semibold text-vinho-700 underline">Termos de uso</Link>. Entendo que o app <strong>não é atendimento de urgência</strong>.</Caixa>
          <Caixa marcado={priv} onChange={setPriv}>Li a <Link to="/privacidade" target="_blank" className="font-semibold text-vinho-700 underline">Política de privacidade</Link> e concordo com o tratamento dos meus dados de saúde para o meu acompanhamento médico.</Caixa>
          <Caixa marcado={notif} onChange={setNotif}>Quero receber avisos e lembretes (opcional, dá para mudar depois).</Caixa>
        </div>
        {falha && <Aviso tom="perigo">{falha}</Aviso>}
        <Botao type="submit" tamanho="lg" className="w-full" carregando={enviando}>Criar senha e entrar</Botao>
      </form>
    </Moldura>
  );
}
