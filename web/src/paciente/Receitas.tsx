import { ChevronRight, Download, ExternalLink, FileText, Pill, ShieldCheck, Share2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, dataCurta, dataLonga, useBusca } from "../api";
import { NATIVO, abrirArquivo } from "../nativo";
import { Botao, Cartao, Carregando, Modal, Pilula, Selo, Vazio, useToast } from "../ui";

export interface Documento {
  id: string; tipo: string; titulo: string; data: string; validade: string | null;
  itens: { nome: string; uso: string }[] | null; recado: string | null;
  assinatura_icp: boolean; assinatura_detalhe: string | null; lido_em: string | null; criado_em: string;
  arquivo_id: string | null; arquivo_nome: string | null; sha256: string | null;
}
export const TIPO_DOC: Record<string, string> = { receita: "Receita", plano_alimentar: "Plano alimentar", pedido_exames: "Pedido de exames", atestado: "Atestado", orientacao: "Orientação", outro: "Documento" };

async function compartilhar(d: Documento, toast: (m: string, t?: "erro") => void) {
  if (!d.arquivo_id) return;
  if (NATIVO) {
    // No app: abre o PDF no navegador do celular, que tem o botão de compartilhar do sistema.
    try { await abrirArquivo(`/api/arquivos/${d.arquivo_id}`); } catch { toast("Não deu para abrir o PDF agora.", "erro"); }
    return;
  }
  try {
    const r = await fetch(`/api/arquivos/${d.arquivo_id}`, { credentials: "same-origin" });
    const blob = await r.blob();
    const arq = new File([blob], d.arquivo_nome ?? "documento.pdf", { type: blob.type || "application/pdf" });
    if (navigator.canShare?.({ files: [arq] })) await navigator.share({ files: [arq], title: d.titulo });
    else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(arq);
      a.download = arq.name;
      a.click();
      URL.revokeObjectURL(a.href);
      toast("PDF baixado. Agora é só enviar para a farmácia.");
    }
  } catch (x) {
    if ((x as Error).name !== "AbortError") toast("Não deu para compartilhar agora.", "erro");
  }
}

function Assinatura({ d }: { d: Documento }) {
  return d.assinatura_icp ? (
    <div className="flex items-start gap-3 rounded-2xl bg-ok-fundo px-4 py-3 text-ok">
      <ShieldCheck className="mt-0.5 size-5 shrink-0" />
      <div className="text-sm leading-relaxed">
        <p className="font-semibold">Assinada digitalmente (ICP-Brasil)</p>
        <p className="text-tinta/80">Vale em qualquer farmácia. Confira no <a className="font-medium underline" href="https://validar.iti.gov.br" target="_blank" rel="noreferrer">validador oficial do ITI</a>.</p>
      </div>
    </div>
  ) : null;
}

export default function Receitas() {
  const { dados, recarregar } = useBusca<Documento[]>("/api/p/documentos");
  const [filtro, setFiltro] = useState("todos");
  const [aberto, setAberto] = useState<Documento | null>(null);
  const toast = useToast();

  const receitaAtual = dados?.find((d) => d.tipo === "receita");
  useEffect(() => {
    if (receitaAtual && !receitaAtual.lido_em) void api.post(`/api/p/documentos/${receitaAtual.id}/lido`).then(recarregar);
  }, [receitaAtual, recarregar]);

  const outros = useMemo(() => (dados ?? []).filter((d) => d.id !== receitaAtual?.id && (filtro === "todos" || d.tipo === filtro)), [dados, receitaAtual, filtro]);
  const tipos = useMemo(() => Array.from(new Set((dados ?? []).filter((d) => d.id !== receitaAtual?.id).map((d) => d.tipo))), [dados, receitaAtual]);

  function abrir(d: Documento) {
    setAberto(d);
    if (!d.lido_em) void api.post(`/api/p/documentos/${d.id}/lido`).then(recarregar);
  }

  if (!dados) return <Carregando />;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="titulo-serif text-[32px] font-semibold leading-tight">Receitas e documentos</h1>
        <p className="mt-1 text-suave">Tudo o que a Dra. enviou para você, sempre à mão.</p>
      </div>

      {receitaAtual ? (
        <Cartao className="overflow-hidden">
          <div className="flex items-start justify-between gap-3 border-b border-linha bg-gradient-to-br from-vinho-50 to-papel px-5 py-5">
            <div>
              <p className="text-sm font-medium text-vinho-700">Receita atual</p>
              <p className="mt-0.5 text-xl font-semibold">Emitida em {dataLonga(receitaAtual.data)}</p>
              {receitaAtual.validade && <p className="mt-1 text-sm text-suave">Válida até {dataCurta(receitaAtual.validade)}</p>}
            </div>
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-vinho-600 text-white"><Pill className="size-6" /></span>
          </div>
          <div className="space-y-5 p-5">
            {receitaAtual.itens?.length ? (
              <ol className="space-y-3">
                {receitaAtual.itens.map((it, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-creme-escuro text-sm font-semibold">{i + 1}</span>
                    <div><p className="font-semibold">{it.nome}</p><p className="text-[15px] leading-relaxed text-suave">{it.uso}</p></div>
                  </li>
                ))}
              </ol>
            ) : null}
            {receitaAtual.recado && (
              <blockquote className="rounded-2xl border-l-4 border-magenta bg-creme px-4 py-3 text-[15px] leading-relaxed">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-suave">Recado da Dra.</p>“{receitaAtual.recado}”
              </blockquote>
            )}
            <Assinatura d={receitaAtual} />
            {receitaAtual.arquivo_id && (
              <div className="grid grid-cols-2 gap-3">
                <a href={`/api/arquivos/${receitaAtual.arquivo_id}`} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-full bg-vinho-600 font-semibold text-white transition hover:bg-vinho-700"><FileText className="size-5" />Abrir PDF</a>
                <Botao variante="secundario" icone={<Share2 className="size-5" />} onClick={() => compartilhar(receitaAtual, toast)}>Compartilhar</Botao>
              </div>
            )}
          </div>
        </Cartao>
      ) : (
        <Vazio icone={<Pill className="size-8" />} titulo="Nenhuma receita ainda" texto="Quando a Dra. enviar, ela aparece aqui e você recebe um aviso." />
      )}

      {(dados.length > 1 || (!receitaAtual && dados.length)) && (
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-suave">Anteriores e outros documentos</h2>
          </div>
          {tipos.length > 1 && (
            <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
              <Pilula ativo={filtro === "todos"} onClick={() => setFiltro("todos")}>Todos</Pilula>
              {tipos.map((t) => <Pilula key={t} ativo={filtro === t} onClick={() => setFiltro(t)}>{TIPO_DOC[t] ?? t}</Pilula>)}
            </div>
          )}
          <Cartao className="divide-y divide-linha">
            {outros.map((d) => (
              <button key={d.id} onClick={() => abrir(d)} className="flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-creme/60">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-creme-escuro text-vinho-700"><FileText className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><span className="truncate font-semibold">{d.titulo}</span>{!d.lido_em && <Selo tom="marca">Novo</Selo>}</span>
                  <span className="text-sm text-suave">{TIPO_DOC[d.tipo] ?? d.tipo} · {dataCurta(d.data)}{d.assinatura_icp ? " · assinado" : ""}</span>
                </span>
                <ChevronRight className="size-5 text-apagado" />
              </button>
            ))}
            {outros.length === 0 && <p className="p-5 text-suave">Nada por aqui.</p>}
          </Cartao>
        </section>
      )}

      <Modal aberto={!!aberto} onFechar={() => setAberto(null)} titulo={aberto?.titulo ?? ""}>
        {aberto && (
          <div className="space-y-4">
            <p className="text-suave">{TIPO_DOC[aberto.tipo]} · {dataLonga(aberto.data)}{aberto.validade ? ` · válido até ${dataCurta(aberto.validade)}` : ""}</p>
            {aberto.itens?.length ? <ul className="space-y-2">{aberto.itens.map((it, i) => <li key={i}><p className="font-semibold">{it.nome}</p><p className="text-sm text-suave">{it.uso}</p></li>)}</ul> : null}
            {aberto.recado && <p className="rounded-2xl bg-creme px-4 py-3 text-[15px]">“{aberto.recado}”</p>}
            <Assinatura d={aberto} />
            {aberto.arquivo_id && (
              <div className="grid grid-cols-2 gap-3">
                <a href={`/api/arquivos/${aberto.arquivo_id}`} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-full bg-vinho-600 font-semibold text-white hover:bg-vinho-700"><ExternalLink className="size-5" />Abrir PDF</a>
                <Botao variante="secundario" icone={<Download className="size-5" />} onClick={() => compartilhar(aberto, toast)}>Salvar</Botao>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
