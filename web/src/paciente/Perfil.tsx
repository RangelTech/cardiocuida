import { Download, FileText, KeyRound, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { api, dataCurta, dataLonga, idade, PLANO, useBusca } from "../api";
import { useSessao } from "../sessao";
import { Aviso, Botao, Campo, Cartao, Carregando, Modal, cx, useToast } from "../ui";

interface Perfil {
  paciente: { nome: string; nascimento: string | null; celular: string | null; email: string | null; plano: string | null; plano_inicio: string | null; login: string | null };
  consentimentos: { documento: string; versao: string; aceito_em: string; revogado_em: string | null }[];
  versao_termos: string;
}
const DOC: Record<string, string> = { termos: "Termos de uso", privacidade: "Política de privacidade", notificacoes: "Avisos e lembretes" };

function Interruptor({ ligado, onChange, rotulo }: { ligado: boolean; onChange: (v: boolean) => void; rotulo: string }) {
  return (
    <button role="switch" aria-checked={ligado} aria-label={rotulo} onClick={() => onChange(!ligado)} className={cx("relative h-7 w-12 shrink-0 rounded-full transition", ligado ? "bg-vinho-600" : "bg-creme-escuro")}>
      <span className={cx("absolute top-0.5 size-6 rounded-full bg-white shadow transition-all", ligado ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

export default function Perfil() {
  const { dados, recarregar } = useBusca<Perfil>("/api/p/perfil");
  const { sair } = useSessao();
  const nav = useNavigate();
  const toast = useToast();
  const [cel, setCel] = useState<string | null>(null), [email, setEmail] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [modal, setModal] = useState<null | "senha" | "excluir">(null);
  const [atual, setAtual] = useState(""), [nova, setNova] = useState(""), [conf, setConf] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  if (!dados) return <Carregando />;
  const p = dados.paciente;
  const ativos = new Map(dados.consentimentos.filter((c) => !c.revogado_em).map((c) => [c.documento, c]));

  async function salvarContato(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try { await api.patch("/api/p/perfil", { celular: cel ?? undefined, email: email ?? undefined }); toast("Contato atualizado."); setCel(null); setEmail(null); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); } finally { setSalvando(false); }
  }
  async function notificacoes(v: boolean) {
    try { await api.post("/api/p/consentimentos/notificacoes", { aceito: v }); toast(v ? "Avisos ligados." : "Avisos desligados."); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); }
  }
  async function trocarSenha(e: FormEvent) {
    e.preventDefault();
    if (nova !== conf) return setErro("As duas senhas novas não são iguais.");
    setSalvando(true); setErro(null);
    try { await api.post("/api/p/senha", { atual, nova }); toast("Senha alterada."); setModal(null); setAtual(""); setNova(""); setConf(""); } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }
  async function excluir(e: FormEvent) {
    e.preventDefault();
    setSalvando(true); setErro(null);
    try { await api.post("/api/p/excluir-conta", { senha: atual, confirmacao: conf }); location.href = "/excluir-conta?feito=1"; } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }
  const fechar = () => { setModal(null); setErro(null); setAtual(""); setNova(""); setConf(""); };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <span className="grid size-16 place-items-center rounded-full bg-vinho-100 text-xl font-semibold text-vinho-700">{p.nome.split(" ").slice(0, 2).map((x) => x[0]).join("")}</span>
        <div>
          <h1 className="titulo-serif text-[28px] font-semibold leading-tight">{p.nome}</h1>
          <p className="text-suave">{[idade(p.nascimento) ? `${idade(p.nascimento)} anos` : null, p.plano ? PLANO[p.plano] : null, p.plano_inicio ? `desde ${dataCurta(p.plano_inicio)}` : null].filter(Boolean).join(" · ")}</p>
        </div>
      </div>

      <Cartao className="p-5">
        <p className="mb-4 font-semibold">Contato</p>
        <form onSubmit={salvarContato} className="space-y-4">
          <Campo rotulo="Celular" inputMode="tel" value={cel ?? p.celular ?? ""} onChange={(e) => setCel(e.target.value)} />
          <Campo rotulo="E-mail" type="email" value={email ?? p.email ?? ""} onChange={(e) => setEmail(e.target.value)} />
          {(cel !== null || email !== null) && <Botao type="submit" carregando={salvando}>Salvar contato</Botao>}
        </form>
        <p className="mt-4 text-sm text-suave">Seu acesso: <span className="font-medium text-tinta">{p.login}</span></p>
      </Cartao>

      <Cartao className="divide-y divide-linha">
        <div className="flex items-center gap-4 px-5 py-4">
          <div className="min-w-0 flex-1"><p className="font-semibold">Avisos e lembretes</p><p className="text-sm text-suave">Receita nova, comentário em exame, consulta e lembrete de registro.</p></div>
          <Interruptor rotulo="Avisos e lembretes" ligado={ativos.has("notificacoes")} onChange={notificacoes} />
        </div>
        <button onClick={() => setModal("senha")} className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-creme/60"><KeyRound className="size-5 text-vinho-700" /><span className="flex-1 font-medium">Trocar senha</span></button>
      </Cartao>

      <section>
        <h2 className="mb-3 px-1 text-sm font-semibold uppercase tracking-wider text-suave">Privacidade (LGPD)</h2>
        <Cartao className="divide-y divide-linha">
          {(["termos", "privacidade"] as const).map((d) => (
            <div key={d} className="flex items-center gap-4 px-5 py-4">
              <ShieldCheck className="size-5 shrink-0 text-ok" />
              <div className="min-w-0 flex-1"><p className="font-medium">{DOC[d]}</p><p className="text-sm text-suave">{ativos.get(d) ? `Aceito em ${dataLonga(ativos.get(d)!.aceito_em)} · versão ${ativos.get(d)!.versao}` : "Pendente"}</p></div>
              <Link to={d === "termos" ? "/termos" : "/privacidade"} target="_blank" className="text-sm font-semibold text-vinho-700 hover:underline">Ler</Link>
            </div>
          ))}
          <a href="/api/p/exportar" className="flex items-center gap-4 px-5 py-4 hover:bg-creme/60"><Download className="size-5 text-vinho-700" /><span className="min-w-0 flex-1"><span className="block font-medium">Baixar meus dados</span><span className="text-sm text-suave">Tudo o que você tem no app, em um arquivo.</span></span></a>
          <Link to="/suporte" className="flex items-center gap-4 px-5 py-4 hover:bg-creme/60"><FileText className="size-5 text-vinho-700" /><span className="flex-1 font-medium">Ajuda e suporte</span></Link>
          <button onClick={() => setModal("excluir")} className="flex w-full items-center gap-4 px-5 py-4 text-left text-perigo hover:bg-perigo-fundo/50"><Trash2 className="size-5" /><span className="flex-1 font-medium">Excluir minha conta</span></button>
        </Cartao>
      </section>

      <Botao variante="secundario" className="w-full" icone={<LogOut className="size-5" />} onClick={async () => { await sair(); nav("/entrar"); }}>Sair</Botao>

      <Modal aberto={modal === "senha"} onFechar={fechar} titulo="Trocar senha">
        <form onSubmit={trocarSenha} className="space-y-4">
          <Campo rotulo="Senha atual" type="password" autoComplete="current-password" value={atual} onChange={(e) => setAtual(e.target.value)} />
          <Campo rotulo="Nova senha" type="password" autoComplete="new-password" value={nova} onChange={(e) => setNova(e.target.value)} ajuda="Pelo menos 8 caracteres, com letras e números." />
          <Campo rotulo="Repita a nova senha" type="password" autoComplete="new-password" value={conf} onChange={(e) => setConf(e.target.value)} />
          {erro && <Aviso tom="perigo">{erro}</Aviso>}
          <Botao type="submit" className="w-full" carregando={salvando}>Salvar</Botao>
        </form>
      </Modal>

      <Modal aberto={modal === "excluir"} onFechar={fechar} titulo="Excluir conta">
        <form onSubmit={excluir} className="space-y-4">
          <Aviso tom="perigo" titulo="Isso não tem volta.">Apagamos seu acesso, seus registros de pressão e medidas, os exames que você enviou e suas atividades. Receitas e documentos emitidos pela Dra. continuam no prontuário dela, como a lei exige.</Aviso>
          <Campo rotulo="Sua senha" type="password" autoComplete="current-password" value={atual} onChange={(e) => setAtual(e.target.value)} />
          <Campo rotulo='Digite EXCLUIR para confirmar' value={conf} onChange={(e) => setConf(e.target.value.toUpperCase())} />
          {erro && <Aviso tom="perigo">{erro}</Aviso>}
          <Botao type="submit" variante="perigo" className="w-full" carregando={salvando} disabled={conf !== "EXCLUIR" || !atual}>Excluir definitivamente</Botao>
          <p className="text-center text-sm text-suave">Prefere baixar seus dados antes? <a href="/api/p/exportar" className="font-semibold text-vinho-700">Baixar</a></p>
        </form>
      </Modal>
    </div>
  );
}
