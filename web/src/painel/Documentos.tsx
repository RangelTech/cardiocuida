import { FileText, FileUp, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { api, dataCurta, relativo, useBusca } from "../api";
import { TIPO_DOC } from "../paciente/Receitas";
import { Botao, Cartao, Carregando, Kpi, Pilula, Selo, Vazio, useToast } from "../ui";
import { Avatar, Cabecalho, useClinico } from "./comum";

interface DocE { id: string; tipo: string; titulo: string; data: string; validade: string | null; assinatura_icp: boolean; lido_em: string | null; criado_em: string; arquivo_id: string | null; paciente_id: string; nome: string }

export default function Documentos() {
  const { dados, recarregar } = useBusca<DocE[]>("/api/e/documentos");
  const { medica } = useClinico();
  const [tipo, setTipo] = useState("");
  const [busca, setBusca] = useState("");
  const toast = useToast();
  const lista = useMemo(() => (dados ?? []).filter((d) => (!tipo || d.tipo === tipo) && (!busca || d.nome.toLowerCase().includes(busca.toLowerCase()) || d.titulo.toLowerCase().includes(busca.toLowerCase()))), [dados, tipo, busca]);
  const k = useMemo(() => {
    const l = dados ?? [];
    const mes = new Date(Date.now() - 30 * 86400e3).toISOString();
    return { mes: l.filter((d) => d.criado_em >= mes).length, naoLidos: l.filter((d) => !d.lido_em).length, icp: l.length ? Math.round((100 * l.filter((d) => d.assinatura_icp).length) / l.length) : 0, vencendo: l.filter((d) => d.tipo === "receita" && d.validade && d.validade <= new Date(Date.now() + 15 * 86400e3).toISOString().slice(0, 10) && d.validade >= new Date().toISOString().slice(0, 10)).length };
  }, [dados]);

  async function remover(d: DocE) {
    if (!confirm(`Remover "${d.titulo}" de ${d.nome}? O paciente deixa de ver no app.`)) return;
    try { await api.del(`/api/e/documentos/${d.id}`); toast("Documento removido."); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); }
  }

  return (
    <div>
      <Cabecalho titulo="Receitas e documentos" subtitulo="PDFs assinados no Amigo (ICP-Brasil) entregues no app do paciente." acoes={<Link to="/painel/documentos/enviar"><Botao icone={<FileUp className="size-4" />}>Enviar documento</Botao></Link>} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi rotulo="Enviados em 30 dias" valor={k.mes} />
        <Kpi rotulo="Ainda não abertos" valor={k.naoLidos} tom={k.naoLidos ? "atencao" : undefined} />
        <Kpi rotulo="Com assinatura ICP-Brasil" valor={`${k.icp}%`} tom="ok" />
        <Kpi rotulo="Receitas vencendo (15 dias)" valor={k.vencendo} tom={k.vencendo ? "atencao" : undefined} />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-apagado" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar paciente ou título" className="h-11 w-full rounded-full border border-linha bg-white pl-11 pr-4 focus:border-vinho-400 focus:outline-none focus:ring-4 focus:ring-vinho-100" />
        </label>
        <div className="flex gap-1.5 overflow-x-auto">
          <Pilula ativo={!tipo} onClick={() => setTipo("")}>Todos</Pilula>
          {Object.entries(TIPO_DOC).map(([id, n]) => <Pilula key={id} ativo={tipo === id} onClick={() => setTipo(id)}>{n}</Pilula>)}
        </div>
      </div>
      {!dados ? <Carregando /> : lista.length === 0 ? <Cartao><Vazio icone={<FileText className="size-8" />} titulo="Nenhum documento" /></Cartao> : (
        <Cartao className="divide-y divide-linha p-0">
          {lista.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
              <Link to={`/painel/pacientes/${d.paciente_id}?aba=documentos`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar nome={d.nome} tamanho="sm" />
                <span className="min-w-0"><span className="block truncate font-semibold">{d.titulo}</span><span className="text-sm text-suave">{d.nome} · {TIPO_DOC[d.tipo]} · {dataCurta(d.data)}</span></span>
              </Link>
              {d.assinatura_icp ? <Selo tom="ok">ICP-Brasil</Selo> : <Selo>sem ICP</Selo>}
              {d.lido_em ? <Selo tom="ok">Lido {relativo(d.lido_em)}</Selo> : <Selo tom="atencao">Não lido</Selo>}
              {d.arquivo_id && <a href={`/api/arquivos/${d.arquivo_id}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-vinho-700 hover:underline">PDF</a>}
              {medica && <button onClick={() => remover(d)} className="grid size-9 place-items-center rounded-full text-apagado hover:bg-perigo-fundo hover:text-perigo" aria-label="Remover"><Trash2 className="size-4" /></button>}
            </div>
          ))}
        </Cartao>
      )}
    </div>
  );
}
