import { ArrowDownUp, Download, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { hojeIso, num, PLANO, somarDias, useBusca } from "../api";
import { DistribuicaoPa } from "../graficos";
import { Campo, Cartao, Carregando, Kpi, Pilula, Selo, cx } from "../ui";
import { Botao } from "../ui";
import { CLASSE_PA, Cabecalho } from "./comum";

interface Linha { id: string; nome: string; plano: string | null; pa_media: string | null; pas: number | null; pad: number | null; medidas_pa: number; pct_dentro_meta: number | null; classe: string | null; peso_ini: number | null; peso_fim: number | null; peso_var: number | null; cintura_var: number | null; aerobico_min: number; aerobico_pct: number | null }
interface Rel { de: string; ate: string; plano: string | null; linhas: Linha[]; consultas: { status: string; n: number }[]; exames: { recebidos: number; pendentes: number } | null }
type Col = "nome" | "pas" | "pct_dentro_meta" | "peso_var" | "cintura_var" | "aerobico_pct" | "medidas_pa";

const ATALHOS = [{ d: 30, n: "30 dias" }, { d: 90, n: "3 meses" }, { d: 180, n: "6 meses" }, { d: 365, n: "12 meses" }];

export default function Relatorios() {
  const [de, setDe] = useState(somarDias(hojeIso(), -90));
  const [ate, setAte] = useState(hojeIso());
  const [plano, setPlano] = useState("");
  const [ordem, setOrdem] = useState<{ c: Col; asc: boolean }>({ c: "nome", asc: true });
  const { dados } = useBusca<Rel>(`/api/e/relatorios?de=${de}&ate=${ate}${plano ? `&plano=${plano}` : ""}`);

  const linhas = useMemo(() => {
    const l = [...(dados?.linhas ?? [])];
    l.sort((a, b) => {
      const x = a[ordem.c], y = b[ordem.c];
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      const r = typeof x === "string" ? x.localeCompare(String(y)) : (x as number) - (y as number);
      return ordem.asc ? r : -r;
    });
    return l;
  }, [dados, ordem]);

  const agg = useMemo(() => {
    const l = dados?.linhas ?? [];
    const comPa = l.filter((x) => x.pct_dentro_meta != null);
    const comPeso = l.filter((x) => x.peso_var != null);
    const classes: Record<string, number> = {};
    for (const x of l) if (x.classe) classes[x.classe] = (classes[x.classe] ?? 0) + 1;
    const cons = Object.fromEntries((dados?.consultas ?? []).map((c) => [c.status, c.n]));
    const feitas = (cons.realizada ?? 0), faltas = (cons.faltou ?? 0);
    return {
      pct: comPa.length ? Math.round(comPa.reduce((s, x) => s + x.pct_dentro_meta!, 0) / comPa.length) : null,
      pesoTotal: comPeso.reduce((s, x) => s + x.peso_var!, 0), pesoMedio: comPeso.length ? comPeso.reduce((s, x) => s + x.peso_var!, 0) / comPeso.length : null,
      perderam: comPeso.filter((x) => x.peso_var! <= -1).length, comPeso: comPeso.length,
      aerob: l.length ? Math.round(l.reduce((s, x) => s + (x.aerobico_pct ?? 0), 0) / l.length) : null,
      classes, feitas, faltas, comparecimento: feitas + faltas ? Math.round((100 * feitas) / (feitas + faltas)) : null,
    };
  }, [dados]);

  function csv() {
    const cab = ["Paciente", "Plano", "PA média", "Medidas de PA", "% na meta", "Classificação", "Peso inicial", "Peso final", "Variação peso (kg)", "Variação cintura (cm)", "Aeróbico (min)", "Aeróbico (% da meta)"];
    const f = (v: unknown) => (v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : `"${String(v).replace(/"/g, '""')}"`);
    const corpo = linhas.map((l) => [l.nome, l.plano ? PLANO[l.plano] : "", l.pa_media, l.medidas_pa, l.pct_dentro_meta, l.classe ? CLASSE_PA[l.classe]?.nome : "", l.peso_ini, l.peso_fim, l.peso_var, l.cintura_var, l.aerobico_min, l.aerobico_pct].map(f).join(";"));
    const blob = new Blob(["﻿" + [cab.join(";"), ...corpo].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `relatorio-cardiocuida-${de}-a-${ate}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const Th = ({ c, children, className }: { c: Col; children: React.ReactNode; className?: string }) => (
    <th className={cx("px-3 py-3", className)}>
      <button onClick={() => setOrdem({ c, asc: ordem.c === c ? !ordem.asc : c === "nome" })} className={cx("inline-flex items-center gap-1 uppercase", ordem.c === c && "text-vinho-700")}>{children}<ArrowDownUp className="size-3" /></button>
    </th>
  );
  const pesoGraf = linhas.filter((l) => l.peso_var != null).map((l) => ({ nome: l.nome.split(" ")[0], v: l.peso_var! })).sort((a, b) => a.v - b.v);

  return (
    <div>
      <Cabecalho titulo="Relatórios" subtitulo="Resultados da carteira no período. Use para acompanhar e para mostrar a evolução nos retornos." acoes={<>
        <Botao variante="secundario" icone={<Download className="size-4" />} onClick={csv} disabled={!dados}>Exportar CSV</Botao>
        <Botao variante="secundario" icone={<Printer className="size-4" />} onClick={() => print()}>Imprimir</Botao>
      </>} />

      <Cartao className="nao-imprimir mb-6 flex flex-wrap items-end gap-4 p-5">
        <div className="flex gap-1.5">{ATALHOS.map((a) => <Pilula key={a.d} ativo={de === somarDias(ate, -a.d) && ate === hojeIso()} onClick={() => { setAte(hojeIso()); setDe(somarDias(hojeIso(), -a.d)); }}>{a.n}</Pilula>)}</div>
        <Campo rotulo="De" type="date" value={de} max={ate} onChange={(e) => setDe(e.target.value)} className="w-[170px]" />
        <Campo rotulo="Até" type="date" value={ate} min={de} max={hojeIso()} onChange={(e) => setAte(e.target.value)} className="w-[170px]" />
        <div className="flex gap-1.5"><Pilula ativo={!plano} onClick={() => setPlano("")}>Todos os planos</Pilula><Pilula ativo={plano === "anual"} onClick={() => setPlano("anual")}>Anual</Pilula><Pilula ativo={plano === "semestral"} onClick={() => setPlano("semestral")}>Semestral</Pilula></div>
      </Cartao>

      {!dados ? <Carregando /> : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi rotulo="Medidas de PA na meta" valor={agg.pct != null ? `${agg.pct}%` : "—"} detalhe="média entre pacientes" tom={agg.pct != null ? (agg.pct >= 70 ? "ok" : "atencao") : undefined} />
            <Kpi rotulo="Peso perdido na carteira" valor={`${num(-agg.pesoTotal)} kg`} detalhe={`${agg.perderam} de ${agg.comPeso} perderam 1 kg ou mais`} tom="ok" />
            <Kpi rotulo="Adesão ao aeróbico" valor={agg.aerob != null ? `${agg.aerob}%` : "—"} detalhe="minutos feitos ÷ meta" />
            <Kpi rotulo="Comparecimento" valor={agg.comparecimento != null ? `${agg.comparecimento}%` : "—"} detalhe={`${agg.feitas} realizadas · ${agg.faltas} faltas · ${dados.exames?.recebidos ?? 0} exames recebidos`} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Cartao className="p-6">
              <p className="font-semibold">Variação de peso por paciente</p>
              <p className="mb-3 text-sm text-suave">kg no período (verde = perdeu)</p>
              <ResponsiveContainer width="100%" height={Math.max(200, pesoGraf.length * 26)}>
                <BarChart data={pesoGraf} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid stroke="#eee6d6" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12, fill: "#8a7d72" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="nome" tick={{ fontSize: 12, fill: "#4a3f38" }} axisLine={false} tickLine={false} width={80} />
                  <Tooltip formatter={(v) => [`${Number(v) > 0 ? "+" : ""}${Number(v).toLocaleString("pt-BR")} kg`, "Variação"]} contentStyle={{ borderRadius: 12, border: "1px solid #e3dccb" }} cursor={{ fill: "#f3ede0" }} />
                  <Bar dataKey="v" radius={[0, 5, 5, 0]} isAnimationActive={false}>{pesoGraf.map((d) => <Cell key={d.nome} fill={d.v <= 0 ? "#3e7c59" : "#c27b17"} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </Cartao>
            <Cartao className="p-6">
              <p className="font-semibold">Classificação da PA média no período</p>
              <p className="mb-5 text-sm text-suave">Diretrizes Brasileiras de Hipertensão 2020</p>
              <DistribuicaoPa classes={agg.classes} />
            </Cartao>
          </div>

          <Cartao className="cartao-impressao mt-6 overflow-x-auto p-0">
            <table className="w-full min-w-[900px] text-[15px]">
              <thead>
                <tr className="border-b border-linha text-left text-xs font-semibold tracking-wider text-suave">
                  <Th c="nome" className="pl-5">Paciente</Th>
                  <Th c="pas">PA média</Th>
                  <Th c="pct_dentro_meta">Na meta</Th>
                  <Th c="medidas_pa">Medidas</Th>
                  <Th c="peso_var">Peso</Th>
                  <Th c="cintura_var">Cintura</Th>
                  <Th c="aerobico_pct">Aeróbico</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linha">
                {linhas.map((l) => (
                  <tr key={l.id} className="hover:bg-creme/50">
                    <td className="py-3 pl-5 pr-3"><Link to={`/painel/pacientes/${l.id}`} className="font-semibold hover:underline">{l.nome}</Link><p className="text-xs text-suave">{l.plano ? PLANO[l.plano] : "Sem plano"}</p></td>
                    <td className="px-3 py-3"><span className="num font-semibold">{l.pa_media ?? "—"}</span>{l.classe && <Selo className="ml-2" tom={CLASSE_PA[l.classe]?.tom}>{CLASSE_PA[l.classe]?.nome}</Selo>}</td>
                    <td className={cx("num px-3 py-3 font-semibold", l.pct_dentro_meta != null && (l.pct_dentro_meta >= 70 ? "text-ok" : "text-atencao"))}>{l.pct_dentro_meta != null ? `${l.pct_dentro_meta}%` : "—"}</td>
                    <td className="num px-3 py-3 text-suave">{l.medidas_pa}</td>
                    <td className={cx("num px-3 py-3", l.peso_var != null && (l.peso_var < 0 ? "text-ok" : l.peso_var > 0.5 ? "text-atencao" : ""))}>{l.peso_var != null ? `${l.peso_var > 0 ? "+" : ""}${num(l.peso_var)} kg` : "—"}</td>
                    <td className={cx("num px-3 py-3", l.cintura_var != null && (l.cintura_var < 0 ? "text-ok" : l.cintura_var > 0 ? "text-atencao" : ""))}>{l.cintura_var != null ? `${l.cintura_var > 0 ? "+" : ""}${num(l.cintura_var)} cm` : "—"}</td>
                    <td className="px-3 py-3"><span className="num">{l.aerobico_pct ?? 0}%</span><span className="ml-1 text-xs text-suave">({l.aerobico_min} min)</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Cartao>
        </>
      )}
    </div>
  );
}
