import { Camera, ChevronDown, FileText, FlaskConical, ImageIcon, MessageSquareText, Upload } from "lucide-react";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { api, dataCurta, dataLonga, hojeIso, num, useBusca } from "../api";
import { LinhaSimples } from "../graficos";
import { Aviso, Botao, Campo, Cartao, Carregando, Escolha, Modal, Pilula, Selo, Vazio, cx, useToast } from "../ui";

export interface Resultado { id: string; analito: string; valor: number; unidade: string | null; ref_min: number | null; ref_max: number | null }
export interface Exame {
  id: string; categoria: "laboratorio" | "imagem" | "outro"; titulo: string; data: string; enviado_por: "paciente" | "equipe";
  visto_em: string | null; comentario: string | null; comentado_em: string | null; criado_em: string;
  arquivo_id: string | null; mime: string | null; arquivo_nome: string | null; resultados: Resultado[];
}
export const CATEGORIA: Record<string, string> = { laboratorio: "Laboratório", imagem: "Imagem", outro: "Outro" };

export function situacao(r: Resultado): "alto" | "baixo" | "ok" | null {
  if (r.ref_max != null && r.valor > r.ref_max) return "alto";
  if (r.ref_min != null && r.valor < r.ref_min) return "baixo";
  if (r.ref_min == null && r.ref_max == null) return null;
  return "ok";
}
export function refTexto(r: Resultado) {
  if (r.ref_min != null && r.ref_max != null) return `${num(r.ref_min, 0)}–${num(r.ref_max, 0)}`;
  if (r.ref_max != null) return `até ${num(r.ref_max, 0)}`;
  if (r.ref_min != null) return `acima de ${num(r.ref_min, 0)}`;
  return "";
}
const casas = (v: number) => (Number.isInteger(v) ? 0 : 1);

export function TabelaResultados({ resultados }: { resultados: Resultado[] }) {
  return (
    <div className="divide-y divide-linha">
      {resultados.map((r) => {
        const s = situacao(r);
        return (
          <div key={r.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-medium">{r.analito}</p>
              {refTexto(r) && <p className="text-xs text-suave">Referência {refTexto(r)} {r.unidade}</p>}
            </div>
            <div className="flex items-center gap-2 text-right">
              {s === "alto" && <Selo tom="atencao">acima</Selo>}
              {s === "baixo" && <Selo tom="atencao">abaixo</Selo>}
              <span className={cx("num text-lg font-semibold", s && s !== "ok" && "text-atencao")}>{num(r.valor, casas(r.valor))}</span>
              <span className="w-12 text-left text-xs text-suave">{r.unidade}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function EnviarExame({ aberto, onFechar, onEnviado }: { aberto: boolean; onFechar: () => void; onEnviado: () => void }) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [categoria, setCategoria] = useState("laboratorio");
  const [titulo, setTitulo] = useState("");
  const [data, setData] = useState(hojeIso());
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!arquivo) return setErro("Escolha a foto ou o PDF do exame.");
    const f = new FormData();
    f.set("arquivo", arquivo);
    f.set("categoria", categoria);
    f.set("titulo", titulo);
    f.set("data", data);
    setEnviando(true);
    setErro(null);
    try {
      await api.arquivo("/api/p/exames", f);
      toast("Exame enviado. A Dra. vai avaliar.");
      setArquivo(null); setTitulo("");
      onEnviado();
    } catch (x) { setErro((x as Error).message); } finally { setEnviando(false); }
  }

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Enviar exame">
      <form onSubmit={enviar} className="space-y-4">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" capture={undefined} className="hidden" onChange={(e) => { setArquivo(e.target.files?.[0] ?? null); setErro(null); }} />
        <button type="button" onClick={() => input.current?.click()} className={cx("flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition", arquivo ? "border-ok bg-ok-fundo" : "border-linha bg-creme hover:border-vinho-300")}>
          {arquivo ? <FileText className="size-8 text-ok" /> : <Camera className="size-8 text-vinho-600" />}
          <span className="font-semibold">{arquivo ? arquivo.name : "Tirar foto ou escolher arquivo"}</span>
          <span className="text-sm text-suave">{arquivo ? `${(arquivo.size / 1024 / 1024).toFixed(1)} MB · toque para trocar` : "JPG, PNG ou PDF, até 10 MB"}</span>
        </button>
        <div className="grid grid-cols-2 gap-3">
          <Escolha rotulo="Tipo" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="laboratorio">Laboratório</option>
            <option value="imagem">Imagem</option>
            <option value="outro">Outro</option>
          </Escolha>
          <Campo rotulo="Data do exame" type="date" value={data} max={hojeIso()} onChange={(e) => setData(e.target.value)} />
        </div>
        <Campo rotulo="Nome (opcional)" placeholder="Ex.: Hemograma, Ecocardiograma" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} />
        {erro && <Aviso tom="perigo">{erro}</Aviso>}
        <Botao type="submit" tamanho="lg" className="w-full" carregando={enviando} icone={<Upload className="size-5" />}>Enviar à Dra.</Botao>
        <p className="text-center text-xs text-suave">O arquivo fica guardado com criptografia e só a equipe da Dra. vê.</p>
      </form>
    </Modal>
  );
}

export default function Exames() {
  const { dados, recarregar } = useBusca<Exame[]>("/api/p/exames");
  const [q, setQ] = useSearchParams();
  const [filtro, setFiltro] = useState<"todos" | "laboratorio" | "imagem">("todos");
  const [aberto, setAberto] = useState<string | null>(null);
  const [analito, setAnalito] = useState<string | null>(null);
  const enviar = q.get("enviar") === "1";

  const lista = useMemo(() => (dados ?? []).filter((e) => filtro === "todos" || e.categoria === filtro), [dados, filtro]);
  const analitos = useMemo(() => {
    const m = new Map<string, { x: string; y: number; unidade: string | null; ref_max: number | null }[]>();
    for (const e of [...(dados ?? [])].reverse()) for (const r of e.resultados) {
      const l = m.get(r.analito) ?? [];
      l.push({ x: e.data, y: r.valor, unidade: r.unidade, ref_max: r.ref_max });
      m.set(r.analito, l);
    }
    return [...m.entries()].filter(([, l]) => l.length >= 2);
  }, [dados]);
  const atual = analitos.find(([n]) => n === analito) ?? analitos[0];

  if (!dados) return <Carregando />;
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="titulo-serif text-[32px] font-semibold leading-tight">Exames</h1>
          <p className="mt-1 text-suave">Resultados e comentários da Dra.</p>
        </div>
        <Botao className="hidden sm:inline-flex" icone={<Upload className="size-5" />} onClick={() => setQ({ enviar: "1" })}>Enviar exame</Botao>
      </div>
      <Botao tamanho="lg" className="w-full sm:hidden" icone={<Camera className="size-5" />} onClick={() => setQ({ enviar: "1" })}>Enviar foto ou PDF de exame</Botao>

      {atual && (
        <Cartao className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">Evolução</p>
            <select value={atual[0]} onChange={(e) => setAnalito(e.target.value)} className="h-10 rounded-full border border-linha bg-white px-4 text-sm font-medium focus:outline-none focus:ring-4 focus:ring-vinho-100" aria-label="Escolher exame">
              {analitos.map(([n]) => <option key={n}>{n}</option>)}
            </select>
          </div>
          <div className="mt-3"><LinhaSimples dados={atual[1]} unidade={atual[1][0]?.unidade ?? ""} meta={atual[1].at(-1)?.ref_max ?? null} rotuloMeta="referência" /></div>
          {atual[1].at(-1)?.ref_max != null && <p className="mt-1 text-xs text-suave">Linha tracejada: limite de referência.</p>}
        </Cartao>
      )}

      <div className="flex gap-1.5">
        {([["todos", "Todos"], ["laboratorio", "Laboratório"], ["imagem", "Imagem"]] as const).map(([id, n]) => <Pilula key={id} ativo={filtro === id} onClick={() => setFiltro(id)}>{n}</Pilula>)}
      </div>

      {lista.length === 0 ? (
        <Vazio icone={<FlaskConical className="size-8" />} titulo="Nenhum exame aqui" texto="Envie a foto do resultado e a Dra. avalia." />
      ) : (
        <div className="space-y-3">
          {lista.map((e) => {
            const fora = e.resultados.filter((r) => { const s = situacao(r); return s === "alto" || s === "baixo"; }).length;
            const exp = aberto === e.id;
            return (
              <Cartao key={e.id} className="overflow-hidden">
                <button onClick={() => setAberto(exp ? null : e.id)} className="flex w-full items-center gap-4 px-5 py-4 text-left" aria-expanded={exp}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-creme-escuro text-vinho-700">{e.categoria === "imagem" ? <ImageIcon className="size-5" /> : <FlaskConical className="size-5" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{e.titulo}</span>
                    <span className="text-sm text-suave">{dataCurta(e.data)} · {e.enviado_por === "paciente" ? "enviado por você" : "anexado pela equipe"}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    {e.comentario ? <Selo tom="marca" icone={<MessageSquareText className="size-3" />}>Comentado</Selo> : e.visto_em ? <Selo tom="ok">Visto</Selo> : <Selo>Aguardando</Selo>}
                    {fora > 0 && <span className="text-xs text-atencao">{fora} fora da referência</span>}
                  </span>
                  <ChevronDown className={cx("size-5 shrink-0 text-apagado transition", exp && "rotate-180")} />
                </button>
                {exp && (
                  <div className="animate-aparecer space-y-4 border-t border-linha px-5 pb-5 pt-4">
                    {e.comentario && (
                      <div className="rounded-2xl border-l-4 border-magenta bg-creme px-4 py-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-suave">Comentário da Dra.{e.comentado_em ? ` · ${dataCurta(e.comentado_em)}` : ""}</p>
                        <p className="mt-1 leading-relaxed">{e.comentario}</p>
                      </div>
                    )}
                    {e.resultados.length > 0 ? <TabelaResultados resultados={e.resultados} /> : <p className="text-sm text-suave">{e.visto_em ? "A Dra. já viu este exame." : "A Dra. ainda vai avaliar."}</p>}
                    {e.arquivo_id && <a href={`/api/arquivos/${e.arquivo_id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold text-vinho-700 hover:underline"><FileText className="size-4" />Ver arquivo original</a>}
                    <p className="text-xs text-suave">Data do exame: {dataLonga(e.data)}</p>
                  </div>
                )}
              </Cartao>
            );
          })}
        </div>
      )}
      <EnviarExame aberto={enviar} onFechar={() => setQ({})} onEnviado={() => { setQ({}); void recarregar(); }} />
    </div>
  );
}
