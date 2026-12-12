import { Check, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { api, dataHora, PLANO, relativo, useBusca } from "../api";
import { Botao, Cartao, Carregando, Pilula, Vazio, cx, useToast } from "../ui";
import { Avatar, Cabecalho, REGRA, SeloGravidade } from "./comum";

interface Alerta { id: string; regra: string; gravidade: string; detalhe: string; criado_em: string; resolvido_em: string | null; resolvido_por: string | null; paciente_id: string; nome: string; plano: string | null }

export default function Alertas() {
  const [historico, setHistorico] = useState(false);
  const { dados, recarregar } = useBusca<Alerta[]>(`/api/e/alertas${historico ? "?todos=1" : ""}`);
  const [regra, setRegra] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [ocupado, setOcupado] = useState(false);
  const toast = useToast();

  const lista = useMemo(() => (dados ?? []).filter((a) => !regra || a.regra === regra), [dados, regra]);
  const abertos = lista.filter((a) => !a.resolvido_em);
  const contagem = useMemo(() => { const m: Record<string, number> = {}; for (const a of dados ?? []) if (!a.resolvido_em) m[a.regra] = (m[a.regra] ?? 0) + 1; return m; }, [dados]);

  async function resolver(ids: string[]) {
    setOcupado(true);
    try { await api.post("/api/e/alertas/resolver", { ids }); toast(ids.length > 1 ? `${ids.length} alertas resolvidos.` : "Alerta resolvido."); setSel(new Set()); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); } finally { setOcupado(false); }
  }
  async function reavaliar() {
    setOcupado(true);
    try { await api.post("/api/e/alertas/reavaliar"); toast("Regras reaplicadas em todos os pacientes."); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); } finally { setOcupado(false); }
  }
  const alternar = (id: string) => { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); setSel(n); };

  return (
    <div>
      <Cabecalho titulo="Alertas" subtitulo="Gerados por regras fixas que a Dra. define em Configurações. O app não é monitorado em tempo real." acoes={<Botao variante="secundario" icone={<RefreshCw className="size-4" />} carregando={ocupado} onClick={reavaliar}>Reavaliar agora</Botao>} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto">
          <Pilula ativo={!regra} onClick={() => setRegra("")}>Todos <span className="num ml-1 opacity-60">{Object.values(contagem).reduce((s, n) => s + n, 0)}</span></Pilula>
          {Object.entries(REGRA).map(([k, v]) => <Pilula key={k} ativo={regra === k} onClick={() => setRegra(k)}>{v} <span className="num ml-1 opacity-60">{contagem[k] ?? 0}</span></Pilula>)}
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-suave"><input type="checkbox" checked={historico} onChange={(e) => setHistorico(e.target.checked)} className="size-4 accent-vinho-600" />Mostrar resolvidos</label>
      </div>

      {sel.size > 0 && (
        <div className="sticky top-16 z-20 mb-4 flex items-center justify-between rounded-2xl bg-tinta px-5 py-3 text-white shadow-alta lg:top-4">
          <span className="font-medium">{sel.size} selecionado{sel.size > 1 ? "s" : ""}</span>
          <div className="flex gap-2"><button onClick={() => setSel(new Set())} className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-white/10">Limpar</button><Botao tamanho="sm" variante="claro" icone={<Check className="size-4" />} onClick={() => resolver([...sel])}>Resolver</Botao></div>
        </div>
      )}

      {!dados ? <Carregando /> : lista.length === 0 ? <Cartao><Vazio titulo="Nenhum alerta" texto="Todos dentro do combinado." /></Cartao> : (
        <Cartao className="divide-y divide-linha p-0">
          {abertos.length > 1 && (
            <label className="flex items-center gap-3 px-5 py-3 text-sm font-medium text-suave">
              <input type="checkbox" className="size-4 accent-vinho-600" checked={abertos.every((a) => sel.has(a.id))} onChange={(e) => setSel(e.target.checked ? new Set(abertos.map((a) => a.id)) : new Set())} />Selecionar todos os abertos
            </label>
          )}
          {lista.map((a) => (
            <div key={a.id} className={cx("flex flex-wrap items-center gap-4 px-5 py-4", a.resolvido_em && "opacity-60")}>
              {!a.resolvido_em ? <input type="checkbox" checked={sel.has(a.id)} onChange={() => alternar(a.id)} className="size-4 accent-vinho-600" aria-label={`Selecionar alerta de ${a.nome}`} /> : <span className="w-4" />}
              <Link to={`/painel/pacientes/${a.paciente_id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar nome={a.nome} />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2"><span className="font-semibold">{a.nome}</span><SeloGravidade g={a.gravidade} /><span className="text-sm text-suave">{a.plano ? PLANO[a.plano] : ""}</span></span>
                  <span className="block text-sm text-suave">{REGRA[a.regra] ?? a.regra} · {a.detalhe}</span>
                </span>
              </Link>
              <span className="text-right text-sm text-suave">{a.resolvido_em ? <>Resolvido por {a.resolvido_por ?? "—"}<br />{dataHora(a.resolvido_em)}</> : relativo(a.criado_em)}</span>
              {!a.resolvido_em && <Botao tamanho="sm" variante="secundario" icone={<Check className="size-4" />} onClick={() => resolver([a.id])}>Resolver</Botao>}
            </div>
          ))}
        </Cartao>
      )}
    </div>
  );
}
