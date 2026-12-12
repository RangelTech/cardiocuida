/**
 * Gráficos. Regra única de cor: marca (bordô) = valor; cinza tracejado = meta/referência; âmbar = fora da meta.
 * A meta aparece sempre. Tooltip com data, hora e momento da medida.
 */
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { dataCurta, hora } from "./api";

const C = { marca: "#770933", marca2: "#c98aa3", grade: "#ece5d6", eixo: "#9a8a90", meta: "#8f8186", atencao: "#c27b17", ok: "#3e7c59", fundo: "#fdfbf6" };
const eixo = { stroke: C.eixo, fontSize: 12, tickLine: false, axisLine: false } as const;

function CaixaTooltip({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-linha bg-white/95 px-3.5 py-2.5 text-sm shadow-alta backdrop-blur">{children}</div>;
}

export interface PontoPa { medido_em: string; pas: number; pad: number; pulso?: number | null; momento: string }
const MOMENTO: Record<string, string> = { manha: "manhã", tarde: "tarde", noite: "noite", sintoma: "com sintoma" };

export function GraficoPa({ dados, metaPas, metaPad, altura = 260 }: { dados: PontoPa[]; metaPas: number; metaPad: number; altura?: number }) {
  const pts = dados.map((d) => ({ ...d, t: new Date(d.medido_em).getTime() }));
  if (!pts.length) return <div className="grid place-items-center text-sm text-suave" style={{ height: altura }}>Sem medidas no período.</div>;
  const min = Math.min(60, ...pts.map((p) => p.pad - 8));
  const max = Math.max(160, ...pts.map((p) => p.pas + 8));
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <LineChart data={pts} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={C.grade} vertical={false} />
        <ReferenceArea y1={metaPad} y2={metaPas} fill="#3e7c59" fillOpacity={0.05} />
        <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={(t) => dataCurta(new Date(t))} {...eixo} minTickGap={36} />
        <YAxis domain={[Math.floor(min / 10) * 10, Math.ceil(max / 10) * 10]} {...eixo} width={48} />
        <ReferenceLine y={metaPas} stroke={C.meta} strokeDasharray="5 5" label={{ value: `meta ${metaPas}`, position: "insideTopRight", fill: C.meta, fontSize: 11, stroke: "#fdfbf6", strokeWidth: 4, paintOrder: "stroke", fontWeight: 600 }} />
        <ReferenceLine y={metaPad} stroke={C.meta} strokeDasharray="5 5" label={{ value: `meta ${metaPad}`, position: "insideBottomRight", fill: C.meta, fontSize: 11, stroke: "#fdfbf6", strokeWidth: 4, paintOrder: "stroke", fontWeight: 600 }} />
        <Tooltip
          cursor={{ stroke: C.grade, strokeWidth: 2 }}
          content={({ active, payload }) => {
            const p = active && payload?.[0]?.payload as (PontoPa & { t: number }) | undefined;
            if (!p) return null;
            const fora = p.pas > metaPas || p.pad > metaPad;
            return (
              <CaixaTooltip>
                <p className="text-xs text-suave">{dataCurta(p.medido_em)} · {hora(p.medido_em)} · {MOMENTO[p.momento] ?? p.momento}</p>
                <p className="num mt-0.5 text-base font-semibold">{p.pas}/{p.pad} <span className="text-xs font-normal text-suave">mmHg</span>{p.pulso ? <span className="ml-2 text-xs font-normal text-suave">{p.pulso} bpm</span> : null}</p>
                <p className={fora ? "text-xs font-medium text-atencao" : "text-xs font-medium text-ok"}>{fora ? "Acima da meta" : "Dentro da meta"}</p>
              </CaixaTooltip>
            );
          }}
        />
        <Line type="monotone" dataKey="pas" name="Sistólica" stroke={C.marca} strokeWidth={2.2} dot={pts.length < 60 ? { r: 2.5, fill: C.marca } : false} activeDot={{ r: 5 }} isAnimationActive={false} />
        <Line type="monotone" dataKey="pad" name="Diastólica" stroke={C.marca2} strokeWidth={2.2} dot={pts.length < 60 ? { r: 2.5, fill: C.marca2 } : false} activeDot={{ r: 5 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function LegendaPa() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-suave">
      <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded bg-vinho-600" />Sistólica (máxima)</span>
      <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded bg-[#c98aa3]" />Diastólica (mínima)</span>
      <span className="flex items-center gap-1.5"><i className="h-0 w-4 border-t-2 border-dashed border-[#8f8186]" />Meta</span>
    </div>
  );
}

export function GraficoMedida({ dados, campo, meta, unidade, altura = 220 }: { dados: { medido_em: string; peso?: number | null; cintura?: number | null }[]; campo: "peso" | "cintura"; meta?: number | null; unidade: string; altura?: number }) {
  const pts = dados.filter((d) => d[campo] != null).map((d) => ({ t: new Date(d.medido_em).getTime(), v: d[campo] as number, medido_em: d.medido_em }));
  if (!pts.length) return <div className="grid place-items-center text-sm text-suave" style={{ height: altura }}>Sem registros no período.</div>;
  const vals = pts.map((p) => p.v).concat(meta ? [meta] : []);
  const min = Math.floor(Math.min(...vals) - 2), max = Math.ceil(Math.max(...vals) + 2);
  const id = `g-${campo}`;
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <AreaChart data={pts} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={C.marca} stopOpacity={0.18} />
            <stop offset="100%" stopColor={C.marca} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={C.grade} vertical={false} />
        <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={(t) => dataCurta(new Date(t))} {...eixo} minTickGap={36} />
        <YAxis domain={[min, max]} {...eixo} width={48} />
        {meta ? <ReferenceLine y={meta} stroke={C.meta} strokeDasharray="5 5" label={{ value: `meta ${meta.toLocaleString("pt-BR")} ${unidade}`, position: "insideBottomRight", fill: C.meta, fontSize: 11, stroke: "#fdfbf6", strokeWidth: 4, paintOrder: "stroke", fontWeight: 600 }} /> : null}
        <Tooltip
          cursor={{ stroke: C.grade, strokeWidth: 2 }}
          content={({ active, payload }) => {
            const p = active && (payload?.[0]?.payload as { v: number; medido_em: string } | undefined);
            if (!p) return null;
            return (
              <CaixaTooltip>
                <p className="text-xs text-suave">{dataCurta(p.medido_em)} · {hora(p.medido_em)}</p>
                <p className="num mt-0.5 text-base font-semibold">{p.v.toLocaleString("pt-BR")} {unidade}</p>
              </CaixaTooltip>
            );
          }}
        />
        <Area type="monotone" dataKey="v" stroke={C.marca} strokeWidth={2.2} fill={`url(#${id})`} dot={pts.length < 40 ? { r: 2.5, fill: C.marca } : false} activeDot={{ r: 5 }} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarrasSemana({ dados, meta, altura = 180 }: { dados: { semana: string; minutos: number }[]; meta: number; altura?: number }) {
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <BarChart data={dados} margin={{ top: 10, right: 8, left: -22, bottom: 0 }}>
        <CartesianGrid stroke={C.grade} vertical={false} />
        <XAxis dataKey="semana" tickFormatter={(s) => dataCurta(s)} {...eixo} minTickGap={12} />
        <YAxis {...eixo} width={44} />
        <ReferenceLine y={meta} stroke={C.meta} strokeDasharray="5 5" label={{ value: `meta ${meta} min`, position: "insideTopRight", fill: C.meta, fontSize: 11, stroke: "#fdfbf6", strokeWidth: 4, paintOrder: "stroke", fontWeight: 600 }} />
        <Tooltip cursor={{ fill: "#f3ede0" }} content={({ active, payload }) => {
          const p = active && (payload?.[0]?.payload as { semana: string; minutos: number } | undefined);
          if (!p) return null;
          return <CaixaTooltip><p className="text-xs text-suave">Semana de {dataCurta(p.semana)}</p><p className="num font-semibold">{p.minutos} min de aeróbico</p></CaixaTooltip>;
        }} />
        <Bar dataKey="minutos" radius={[6, 6, 0, 0]} isAnimationActive={false}>
          {dados.map((d) => <Cell key={d.semana} fill={d.minutos >= meta ? C.marca : "#d9b8c5"} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function BarrasDia({ dados, altura = 200 }: { dados: { dia: string; pa: number; medidas: number }[]; altura?: number }) {
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <BarChart data={dados} margin={{ top: 10, right: 8, left: -22, bottom: 0 }}>
        <CartesianGrid stroke={C.grade} vertical={false} />
        <XAxis dataKey="dia" tickFormatter={(s) => dataCurta(s)} {...eixo} minTickGap={24} />
        <YAxis {...eixo} width={44} allowDecimals={false} />
        <Tooltip cursor={{ fill: "#f3ede0" }} content={({ active, payload }) => {
          const p = active && (payload?.[0]?.payload as { dia: string; pa: number; medidas: number } | undefined);
          if (!p) return null;
          return <CaixaTooltip><p className="text-xs text-suave">{dataCurta(p.dia)}</p><p className="num font-semibold">{p.pa} pressões · {p.medidas} medidas</p></CaixaTooltip>;
        }} />
        <Bar dataKey="pa" stackId="a" fill={C.marca} isAnimationActive={false} />
        <Bar dataKey="medidas" stackId="a" fill={C.marca2} radius={[5, 5, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function LinhaSimples({ dados, altura = 200, unidade, meta, rotuloMeta = "meta" }: { dados: { x: string; y: number }[]; altura?: number; unidade: string; meta?: number | null; rotuloMeta?: string }) {
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <LineChart data={dados} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={C.grade} vertical={false} />
        <XAxis dataKey="x" tickFormatter={(s) => dataCurta(s)} {...eixo} minTickGap={24} />
        <YAxis {...eixo} width={48} domain={["auto", "auto"]} />
        {meta != null && <ReferenceLine y={meta} stroke={C.meta} strokeDasharray="5 5" label={{ value: `${rotuloMeta} ${meta}`, position: "insideTopRight", fill: C.meta, fontSize: 11, stroke: "#fdfbf6", strokeWidth: 4, paintOrder: "stroke", fontWeight: 600 }} />}
        <Tooltip content={({ active, payload }) => {
          const p = active && (payload?.[0]?.payload as { x: string; y: number } | undefined);
          if (!p) return null;
          return <CaixaTooltip><p className="text-xs text-suave">{dataCurta(p.x)}</p><p className="num font-semibold">{p.y.toLocaleString("pt-BR")} {unidade}</p></CaixaTooltip>;
        }} />
        <Line type="monotone" dataKey="y" stroke={C.marca} strokeWidth={2.2} dot={{ r: 3.5, fill: C.marca }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Mini gráfico para tabelas. */
export function Sparkline({ valores, largura = 88, altura = 26, cor = C.marca }: { valores: number[]; largura?: number; altura?: number; cor?: string }) {
  if (valores.length < 2) return <span className="text-xs text-apagado">—</span>;
  const min = Math.min(...valores), max = Math.max(...valores), amp = max - min || 1;
  const d = valores.map((v, i) => `${i ? "L" : "M"}${((i / (valores.length - 1)) * (largura - 4) + 2).toFixed(1)},${(altura - 2 - ((v - min) / amp) * (altura - 4)).toFixed(1)}`).join(" ");
  return <svg width={largura} height={altura} aria-hidden><path d={d} fill="none" stroke={cor} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

/** Distribuição da PA da carteira (barra empilhada horizontal). */
export function DistribuicaoPa({ classes }: { classes: Record<string, number> }) {
  const ordem = [
    { id: "otima", nome: "Ótima", cor: "#3e7c59" },
    { id: "normal", nome: "Normal", cor: "#7fae8f" },
    { id: "pre", nome: "Pré-hipertensão", cor: "#e0b15c" },
    { id: "has1", nome: "Estágio 1", cor: "#c27b17" },
    { id: "has2", nome: "Estágio 2", cor: "#c4553f" },
    { id: "has3", nome: "Estágio 3", cor: "#9b1c14" },
  ];
  const total = ordem.reduce((s, o) => s + (classes[o.id] ?? 0), 0) || 1;
  return (
    <div>
      <div className="flex h-4 overflow-hidden rounded-full bg-creme-escuro">
        {ordem.map((o) => (classes[o.id] ?? 0) > 0 && <div key={o.id} style={{ width: `${((classes[o.id] ?? 0) / total) * 100}%`, background: o.cor }} title={`${o.nome}: ${classes[o.id]}`} />)}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
        {ordem.map((o) => (
          <div key={o.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2 text-suave"><i className="size-2.5 rounded-full" style={{ background: o.cor }} />{o.nome}</span>
            <span className="num font-semibold">{classes[o.id] ?? 0}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
