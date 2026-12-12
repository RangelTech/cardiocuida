import { ArrowLeft, CheckCircle2, FileText, Plus, Send, ShieldAlert, ShieldCheck, UploadCloud, X } from "lucide-react";
import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api, hojeIso, somarDias, useBusca } from "../api";
import { TIPO_DOC } from "../paciente/Receitas";
import { Area, Aviso, Botao, Campo, Cartao, Escolha, cx, useToast } from "../ui";
import { Cabecalho } from "./comum";

interface Conferencia { pdf: boolean; assinado: boolean; icp: boolean; detalhe: string; tamanho?: number; sha256?: string }

export default function EnviarDocumento() {
  const [q] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { dados: pacientes } = useBusca<{ id: string; nome: string; ativo: boolean; ativou: boolean }[]>("/api/e/pacientes");
  const [pid, setPid] = useState(q.get("paciente") ?? "");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [conf, setConf] = useState<Conferencia | null>(null);
  const [conferindo, setConferindo] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [tipo, setTipo] = useState("receita");
  const [titulo, setTitulo] = useState("");
  const [data, setData] = useState(hojeIso());
  const [validade, setValidade] = useState(somarDias(hojeIso(), 180));
  const [itens, setItens] = useState<{ nome: string; uso: string }[]>([{ nome: "", uso: "" }]);
  const [recado, setRecado] = useState("");
  const [notificar, setNotificar] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const pac = pacientes?.find((p) => p.id === pid);

  async function escolher(f: File | undefined) {
    if (!f) return;
    setArquivo(f); setConf(null); setErro(null);
    if (!titulo) setTitulo(`${TIPO_DOC[tipo]} de ${new Date().toLocaleDateString("pt-BR")}`);
    const fd = new FormData();
    fd.set("arquivo", f);
    setConferindo(true);
    try { setConf(await api.arquivo<Conferencia>("/api/e/documentos/conferir", fd)); } catch (x) { setErro((x as Error).message); } finally { setConferindo(false); }
  }
  function soltar(e: DragEvent) { e.preventDefault(); setArrastando(false); void escolher(e.dataTransfer.files?.[0]); }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!pid) return setErro("Escolha o paciente.");
    if (!arquivo) return setErro("Anexe o PDF assinado.");
    const fd = new FormData();
    fd.set("arquivo", arquivo); fd.set("tipo", tipo); fd.set("titulo", titulo); fd.set("data", data);
    if (tipo === "receita" && validade) fd.set("validade", validade);
    fd.set("itens", JSON.stringify(itens.filter((i) => i.nome.trim())));
    fd.set("recado", recado); fd.set("notificar", notificar ? "1" : "0");
    setEnviando(true); setErro(null);
    try {
      await api.arquivo(`/api/e/pacientes/${pid}/documentos`, fd);
      toast(notificar ? `Enviado. ${pac?.nome.split(" ")[0]} recebeu o aviso no app.` : "Documento enviado.");
      nav(`/painel/pacientes/${pid}?aba=documentos`);
    } catch (x) { setErro((x as Error).message); } finally { setEnviando(false); }
  }

  return (
    <div>
      <Link to="/painel/documentos" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-suave hover:text-vinho-700"><ArrowLeft className="size-4" />Documentos</Link>
      <Cabecalho titulo="Enviar documento" subtitulo="Assine no Amigo como sempre, exporte o PDF e solte aqui. O arquivo vai intacto: a assinatura continua válida." />
      <form onSubmit={enviar} className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-6">
          <Cartao className="p-6">
            <p className="mb-4 font-semibold">1. Paciente</p>
            <Escolha value={pid} onChange={(e) => setPid(e.target.value)} aria-label="Paciente">
              <option value="">Escolha o paciente…</option>
              {(pacientes ?? []).filter((p) => p.ativo).map((p) => <option key={p.id} value={p.id}>{p.nome}{p.ativou ? "" : " (ainda sem acesso ao app)"}</option>)}
            </Escolha>
          </Cartao>

          <Cartao className="p-6">
            <p className="mb-4 font-semibold">2. PDF assinado</p>
            <input ref={input} type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => void escolher(e.target.files?.[0])} />
            <div
              role="button" tabIndex={0} onClick={() => input.current?.click()} onKeyDown={(e) => e.key === "Enter" && input.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setArrastando(true); }} onDragLeave={() => setArrastando(false)} onDrop={soltar}
              className={cx("flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition", arrastando ? "border-vinho-500 bg-vinho-50" : arquivo ? "border-linha bg-creme" : "border-linha bg-creme hover:border-vinho-300")}
            >
              {arquivo ? <FileText className="size-10 text-vinho-600" /> : <UploadCloud className="size-10 text-vinho-600" />}
              <p className="mt-3 font-semibold">{arquivo ? arquivo.name : "Arraste o PDF aqui ou clique para escolher"}</p>
              <p className="text-sm text-suave">{arquivo ? `${(arquivo.size / 1024).toFixed(0)} KB · clique para trocar` : "PDF de até 10 MB"}</p>
            </div>
            {conferindo && <p className="mt-4 text-sm text-suave">Conferindo assinatura…</p>}
            {conf && (conf.icp ? (
              <div className="mt-4 flex gap-3 rounded-2xl bg-ok-fundo px-4 py-3 text-ok"><ShieldCheck className="size-6 shrink-0" /><div><p className="font-semibold">Assinatura ICP-Brasil encontrada</p><p className="text-sm text-tinta/80">{conf.detalhe} O paciente verá o selo e o link do validador do ITI.</p></div></div>
            ) : (
              <div className="mt-4 flex gap-3 rounded-2xl bg-atencao-fundo px-4 py-3 text-atencao"><ShieldAlert className="size-6 shrink-0" /><div><p className="font-semibold">{conf.pdf ? "Sem assinatura ICP-Brasil" : "Não é um PDF"}</p><p className="text-sm text-tinta/80">{conf.detalhe} Dá para enviar mesmo assim (ex.: orientação), mas receita de controle precisa da assinatura.</p></div></div>
            ))}
          </Cartao>
        </div>

        <div className="space-y-6">
          <Cartao className="space-y-4 p-6">
            <p className="font-semibold">3. Como aparece para o paciente</p>
            <div className="grid grid-cols-2 gap-3">
              <Escolha rotulo="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>{Object.entries(TIPO_DOC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Escolha>
              <Campo rotulo="Data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
            </div>
            <Campo rotulo="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Receita de dezembro" />
            {tipo === "receita" && <Campo rotulo="Válida até" type="date" value={validade} onChange={(e) => setValidade(e.target.value)} />}
            {(tipo === "receita" || tipo === "pedido_exames") && (
              <div>
                <p className="mb-1.5 text-sm font-medium text-suave">{tipo === "receita" ? "Medicamentos (resumo para leitura rápida no app)" : "Exames pedidos"}</p>
                <div className="space-y-2">
                  {itens.map((it, i) => (
                    <div key={i} className="flex gap-2">
                      <input value={it.nome} onChange={(e) => setItens(itens.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} placeholder={tipo === "receita" ? "Losartana 50 mg" : "Hemograma"} className="h-11 w-2/5 rounded-campo border border-linha bg-white px-3 focus:border-vinho-400 focus:outline-none focus:ring-2 focus:ring-vinho-100" aria-label="Nome" />
                      <input value={it.uso} onChange={(e) => setItens(itens.map((x, j) => (j === i ? { ...x, uso: e.target.value } : x)))} placeholder={tipo === "receita" ? "1 comprimido de manhã" : "em jejum de 8 h"} className="h-11 flex-1 rounded-campo border border-linha bg-white px-3 focus:border-vinho-400 focus:outline-none focus:ring-2 focus:ring-vinho-100" aria-label="Uso" />
                      <button type="button" onClick={() => setItens(itens.length > 1 ? itens.filter((_, j) => j !== i) : [{ nome: "", uso: "" }])} className="grid size-11 shrink-0 place-items-center rounded-full text-apagado hover:bg-creme-escuro" aria-label="Remover"><X className="size-4" /></button>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => setItens([...itens, { nome: "", uso: "" }])} className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-vinho-700"><Plus className="size-4" />Adicionar</button>
              </div>
            )}
            <Area rotulo="Recado (opcional)" rows={3} value={recado} onChange={(e) => setRecado(e.target.value)} placeholder="Ex.: Comece a nova dose no sábado." maxLength={600} />
            <label className="flex items-center gap-3 rounded-2xl bg-creme px-4 py-3"><input type="checkbox" checked={notificar} onChange={(e) => setNotificar(e.target.checked)} className="size-5 accent-vinho-600" /><span className="text-[15px]">Avisar o paciente no app agora</span></label>
          </Cartao>
          {erro && <Aviso tom="perigo">{erro}</Aviso>}
          <Botao type="submit" tamanho="lg" className="w-full" carregando={enviando} icone={<Send className="size-5" />} disabled={!pid || !arquivo}>Enviar para {pac ? pac.nome.split(" ")[0] : "o paciente"}</Botao>
          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-suave"><CheckCircle2 className="size-3.5" />Arquivo guardado com criptografia e impressão digital (SHA-256).</p>
        </div>
      </form>
    </div>
  );
}
