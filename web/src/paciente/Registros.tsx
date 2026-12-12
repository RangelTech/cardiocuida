import { Phone, Trash2, TriangleAlert } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { api, classePa, num, relativo, useBusca } from "../api";
import { GraficoMedida, GraficoPa, LegendaPa, type PontoPa } from "../graficos";
import { Abas, Aviso, Botao, Cartao, Carregando, Modal, Pilula, Selo, cx, useToast } from "../ui";

interface Saude {
  pa: (PontoPa & { id: string; sintoma: string | null })[];
  medidas: { id: string; peso: number | null; cintura: number | null; medido_em: string }[];
  metas: { pas: number; pad: number; peso: number | null; cintura: number | null };
  altura_cm: number | null;
}
const PERIODOS = [{ id: "30", nome: "30 dias" }, { id: "90", nome: "90 dias" }, { id: "180", nome: "6 meses" }, { id: "365", nome: "1 ano" }] as const;

function CampoGrande({ rotulo, valor, onChange, sufixo, autoFocus, max }: { rotulo: string; valor: string; onChange: (v: string) => void; sufixo?: string; autoFocus?: boolean; max?: number }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-suave">{rotulo}</span>
      <span className="relative block">
        <input inputMode="decimal" autoFocus={autoFocus} value={valor} onChange={(e) => onChange(e.target.value.replace(/[^\d,.]/g, "").slice(0, max ?? 5))} className="num h-16 w-full rounded-2xl border border-linha bg-white px-4 text-[28px] font-semibold text-tinta transition placeholder:text-creme-escuro focus:border-vinho-400 focus:outline-none focus:ring-4 focus:ring-vinho-100" placeholder="—" aria-label={rotulo} />
        {sufixo && <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-apagado">{sufixo}</span>}
      </span>
    </label>
  );
}

export default function Registros() {
  const [q, setQ] = useSearchParams();
  const aba = (q.get("aba") === "medidas" ? "medidas" : "pressao") as "pressao" | "medidas";
  const [periodo, setPeriodo] = useState<string>("30");
  const { dados, recarregar } = useBusca<Saude>(`/api/p/saude?dias=${periodo}`);
  const toast = useToast();
  const [pas, setPas] = useState(""), [pad, setPad] = useState(""), [pulso, setPulso] = useState("");
  const [momento, setMomento] = useState<"manha" | "noite" | "sintoma">(() => (new Date().getHours() < 14 ? "manha" : "noite"));
  const [sintoma, setSintoma] = useState("");
  const [peso, setPeso] = useState(""), [cintura, setCintura] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [alerta, setAlerta] = useState<null | "urgente" | "sintoma" | "alta">(null);

  const stats = useMemo(() => {
    if (!dados?.pa.length) return null;
    const n = dados.pa.length;
    const mPas = Math.round(dados.pa.reduce((s, p) => s + p.pas, 0) / n);
    const mPad = Math.round(dados.pa.reduce((s, p) => s + p.pad, 0) / n);
    const dentro = dados.pa.filter((p) => p.pas <= dados.metas.pas && p.pad <= dados.metas.pad).length;
    return { n, mPas, mPad, pct: Math.round((100 * dentro) / n) };
  }, [dados]);

  const nume = (s: string) => (s ? Number(s.replace(",", ".")) : null);

  async function salvarPa(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const a = nume(pas), b = nume(pad);
    if (!a || !b) return setErro("Preencha a sistólica (máxima) e a diastólica (mínima).");
    setSalvando(true);
    try {
      const r = await api.post<{ aviso: null | "urgente" | "sintoma" | "alta" }>("/api/p/pa", { pas: Math.round(a), pad: Math.round(b), pulso: nume(pulso) ? Math.round(nume(pulso)!) : null, momento, sintoma: momento === "sintoma" ? sintoma : undefined });
      setPas(""); setPad(""); setPulso(""); setSintoma("");
      if (r.aviso) setAlerta(r.aviso); else toast("Pressão registrada e enviada à Dra.");
      void recarregar();
    } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }
  async function salvarMedidas(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const p = nume(peso), c = nume(cintura);
    if (!p && !c) return setErro("Informe o peso, a cintura ou os dois.");
    setSalvando(true);
    try {
      await api.post("/api/p/medidas", { peso: p, cintura: c });
      setPeso(""); setCintura("");
      toast("Medidas registradas.");
      void recarregar();
    } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }
  async function apagar(tipo: "pa" | "medida", id: string) {
    if (!confirm("Apagar este registro?")) return;
    try { await api.del(`/api/p/registros/${tipo}/${id}`); toast("Registro apagado."); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); }
  }

  const recentes = useMemo(() => {
    if (!dados) return [];
    const l = [
      ...dados.pa.map((p) => ({ tipo: "pa" as const, id: p.id, em: p.medido_em, txt: `${p.pas}/${p.pad}${p.pulso ? ` · ${p.pulso} bpm` : ""}`, fora: p.pas > dados.metas.pas || p.pad > dados.metas.pad, extra: p.momento === "sintoma" ? "com sintoma" : null })),
      ...dados.medidas.map((m) => ({ tipo: "medida" as const, id: m.id, em: m.medido_em, txt: [m.peso != null ? `${num(m.peso)} kg` : null, m.cintura != null ? `cintura ${num(m.cintura, 0)} cm` : null].filter(Boolean).join(" · "), fora: false, extra: null })),
    ];
    return l.filter((x) => (aba === "pressao" ? x.tipo === "pa" : x.tipo === "medida")).sort((a, b) => b.em.localeCompare(a.em)).slice(0, 8);
  }, [dados, aba]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="titulo-serif text-[32px] font-semibold leading-tight">Registrar</h1>
        <p className="mt-1 text-suave">Seus valores vão direto para a Dra.</p>
      </div>
      <Abas className="flex w-full [&>button]:flex-1" valor={aba} onChange={(v) => { setErro(null); setQ(v === "medidas" ? { aba: "medidas" } : {}); }} opcoes={[{ id: "pressao", nome: "Pressão" }, { id: "medidas", nome: "Medidas" }]} />

      {aba === "pressao" ? (
        <form onSubmit={salvarPa}>
          <Cartao className="p-5">
            <div className="grid grid-cols-3 gap-3">
              <CampoGrande rotulo="Sistólica" valor={pas} onChange={setPas} max={3} />
              <CampoGrande rotulo="Diastólica" valor={pad} onChange={setPad} max={3} />
              <CampoGrande rotulo="Pulso" valor={pulso} onChange={setPulso} max={3} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {([["manha", "Manhã"], ["noite", "Noite"], ["sintoma", "Com sintoma"]] as const).map(([id, n]) => (
                <button key={id} type="button" onClick={() => setMomento(id)} aria-pressed={momento === id} className={cx("h-12 rounded-2xl border text-[15px] font-medium transition", momento === id ? "border-vinho-500 bg-vinho-50 text-vinho-700" : "border-linha bg-white hover:border-vinho-200")}>{n}</button>
              ))}
            </div>
            {momento === "sintoma" && (
              <input value={sintoma} onChange={(e) => setSintoma(e.target.value)} maxLength={300} placeholder="O que você está sentindo? (ex.: dor de cabeça, tontura)" className="mt-3 h-12 w-full rounded-campo border border-linha bg-white px-4 focus:border-vinho-400 focus:outline-none focus:ring-4 focus:ring-vinho-100" />
            )}
            <p className="mt-4 text-sm leading-relaxed text-suave">Sentada, após 5 min de repouso, braço apoiado na altura do coração. Faça 2 medidas com 1 min de intervalo.</p>
          </Cartao>
          {erro && <Aviso tom="perigo" className="mt-4">{erro}</Aviso>}
          <Botao type="submit" tamanho="lg" className="mt-4 w-full" carregando={salvando}>Salvar e enviar à Dra.</Botao>
        </form>
      ) : (
        <form onSubmit={salvarMedidas}>
          <Cartao className="p-5">
            <div className="grid grid-cols-2 gap-3">
              <CampoGrande rotulo="Peso" valor={peso} onChange={setPeso} sufixo="kg" />
              <CampoGrande rotulo="Cintura" valor={cintura} onChange={setCintura} sufixo="cm" />
            </div>
            <p className="mt-4 text-sm leading-relaxed text-suave">Peso: de manhã, em jejum, depois de ir ao banheiro. Cintura: fita na altura do umbigo, sem apertar, ao final da expiração.</p>
          </Cartao>
          {erro && <Aviso tom="perigo" className="mt-4">{erro}</Aviso>}
          <Botao type="submit" tamanho="lg" className="mt-4 w-full" carregando={salvando}>Salvar e enviar à Dra.</Botao>
        </form>
      )}

      <Cartao className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-semibold">{aba === "pressao" ? "Sua pressão" : "Seu peso"}</p>
          <div className="flex gap-1.5 overflow-x-auto">{PERIODOS.map((p) => <Pilula key={p.id} ativo={periodo === p.id} onClick={() => setPeriodo(p.id)}>{p.nome}</Pilula>)}</div>
        </div>
        {!dados ? <Carregando /> : aba === "pressao" ? (
          <>
            {stats && (
              <div className="mt-4 grid grid-cols-3 gap-3 border-b border-linha pb-4">
                <div><p className="text-xs text-suave">Média</p><p className="num text-xl font-bold">{stats.mPas}/{stats.mPad}</p><p className="text-xs text-suave">{classePa(stats.mPas, stats.mPad).nome}</p></div>
                <div><p className="text-xs text-suave">Na meta</p><p className={cx("num text-xl font-bold", stats.pct >= 70 ? "text-ok" : "text-atencao")}>{stats.pct}%</p><p className="text-xs text-suave">das medidas</p></div>
                <div><p className="text-xs text-suave">Medidas</p><p className="num text-xl font-bold">{stats.n}</p><p className="text-xs text-suave">meta {dados.metas.pas}/{dados.metas.pad}</p></div>
              </div>
            )}
            <div className="mt-4"><GraficoPa dados={dados.pa} metaPas={dados.metas.pas} metaPad={dados.metas.pad} /></div>
            <div className="mt-2"><LegendaPa /></div>
          </>
        ) : (
          <div className="mt-4 space-y-6">
            <div><p className="mb-1 text-sm text-suave">Peso (kg)</p><GraficoMedida dados={dados.medidas} campo="peso" meta={dados.metas.peso} unidade="kg" /></div>
            <div><p className="mb-1 text-sm text-suave">Cintura (cm)</p><GraficoMedida dados={dados.medidas} campo="cintura" meta={dados.metas.cintura} unidade="cm" altura={180} /></div>
          </div>
        )}
      </Cartao>

      <section>
        <h2 className="mb-3 px-1 text-sm font-semibold uppercase tracking-wider text-suave">Últimos registros</h2>
        <Cartao className="divide-y divide-linha">
          {recentes.length === 0 && <p className="p-5 text-suave">Nenhum registro no período.</p>}
          {recentes.map((r) => {
            const recente = Date.now() - new Date(r.em).getTime() < 24 * 3600e3;
            return (
              <div key={r.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <span className="text-suave">{relativo(r.em)}</span>
                <span className="flex items-center gap-2">
                  {r.extra && <Selo tom="atencao">{r.extra}</Selo>}
                  <span className={cx("num font-semibold", r.fora && "text-atencao")}>{r.txt}</span>
                  {recente && <button onClick={() => apagar(r.tipo, r.id)} className="grid size-8 place-items-center rounded-full text-apagado hover:bg-creme-escuro hover:text-perigo" aria-label="Apagar registro"><Trash2 className="size-4" /></button>}
                </span>
              </div>
            );
          })}
        </Cartao>
      </section>

      <Modal aberto={!!alerta} onFechar={() => setAlerta(null)} titulo={alerta === "alta" ? "Pressão acima do combinado" : "Atenção"}>
        {alerta === "alta" ? (
          <div className="space-y-4">
            <p className="leading-relaxed">Sua medida ficou acima do limite combinado com a Dra. Descanse 5 minutos e meça de novo. A Dra. vai ver esse registro.</p>
            <p className="text-sm text-suave">Se aparecer dor no peito, falta de ar, dor de cabeça forte ou alteração na visão, procure atendimento.</p>
            <Botao className="w-full" onClick={() => setAlerta(null)}>Entendi</Botao>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-3 rounded-2xl bg-perigo-fundo p-4 text-perigo"><TriangleAlert className="size-6 shrink-0" /><p className="font-semibold leading-relaxed">{alerta === "urgente" ? "Essa pressão está muito alta." : "Você registrou um sintoma."} O app não é monitorado em tempo real.</p></div>
            <p className="leading-relaxed">Se estiver com dor no peito, falta de ar, dor de cabeça forte, fraqueza, alteração na fala ou na visão, <strong>procure um pronto-socorro agora ou ligue 192 (SAMU)</strong>.</p>
            <a href="tel:192" className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-perigo text-base font-semibold text-white"><Phone className="size-5" />Ligar 192</a>
            <Botao variante="secundario" className="w-full" onClick={() => setAlerta(null)}>Estou bem, vou medir de novo</Botao>
          </div>
        )}
      </Modal>
    </div>
  );
}
