import { ArrowLeft, HeartPulse, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { classePa, dataCurta, dataLonga, idade, num, PLANO, useBusca } from "../api";
import { GraficoMedida, GraficoPa, type PontoPa } from "../graficos";
import { Botao, Carregando, Pilula } from "../ui";
import type { Exame } from "./Exames";
import { situacao } from "./Exames";

interface Saude { pa: PontoPa[]; medidas: { medido_em: string; peso: number | null; cintura: number | null }[]; metas: { pas: number; pad: number; peso: number | null; cintura: number | null }; altura_cm: number | null }
interface Perfil { paciente: { nome: string; nascimento: string | null; plano: string | null; plano_inicio: string | null } }

/** Relatório para imprimir ou salvar em PDF e levar à consulta. */
export default function Relatorio() {
  const [dias, setDias] = useState(90);
  const { dados } = useBusca<Saude>(`/api/p/saude?dias=${dias}`);
  const { dados: perfil } = useBusca<Perfil>("/api/p/perfil");
  const { dados: exames } = useBusca<Exame[]>("/api/p/exames");

  const r = useMemo(() => {
    if (!dados) return null;
    const pa = dados.pa, n = pa.length;
    const mPas = n ? Math.round(pa.reduce((s, p) => s + p.pas, 0) / n) : null;
    const mPad = n ? Math.round(pa.reduce((s, p) => s + p.pad, 0) / n) : null;
    const manha = pa.filter((p) => p.momento === "manha"), noite = pa.filter((p) => p.momento === "noite");
    const med = (l: PontoPa[]) => (l.length ? `${Math.round(l.reduce((s, p) => s + p.pas, 0) / l.length)}/${Math.round(l.reduce((s, p) => s + p.pad, 0) / l.length)}` : "—");
    const dentro = pa.filter((p) => p.pas <= dados.metas.pas && p.pad <= dados.metas.pad).length;
    const maior = pa.reduce<PontoPa | null>((a, p) => (!a || p.pas > a.pas ? p : a), null);
    const pesos = dados.medidas.filter((m) => m.peso != null);
    const cint = dados.medidas.filter((m) => m.cintura != null);
    return {
      n, mPas, mPad, manha: med(manha), noite: med(noite), pct: n ? Math.round((100 * dentro) / n) : null, maior,
      sintomas: pa.filter((p) => p.momento === "sintoma").length,
      peso0: pesos[0]?.peso ?? null, peso1: pesos.at(-1)?.peso ?? null, cint0: cint[0]?.cintura ?? null, cint1: cint.at(-1)?.cintura ?? null,
    };
  }, [dados]);

  if (!dados || !perfil || !r) return <Carregando />;
  const p = perfil.paciente;
  const ultimoLab = exames?.find((e) => e.resultados.length);
  const de = new Date(Date.now() - dias * 86400e3);

  return (
    <div className="min-h-screen bg-creme py-6 print:bg-white print:py-0">
      <div className="nao-imprimir mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3 px-5">
        <Link to="/app/evolucao" className="flex items-center gap-2 font-semibold text-vinho-700"><ArrowLeft className="size-5" />Voltar</Link>
        <div className="flex items-center gap-1.5">
          {[30, 90, 180].map((d) => <Pilula key={d} ativo={dias === d} onClick={() => setDias(d)}>{d === 180 ? "6 meses" : `${d} dias`}</Pilula>)}
          <Botao tamanho="sm" icone={<Printer className="size-4" />} onClick={() => print()}>Imprimir / PDF</Botao>
        </div>
      </div>

      <article className="cartao-impressao mx-auto max-w-3xl rounded-cartao bg-white p-8 shadow-suave print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-4 border-b-2 border-vinho-600 pb-5">
          <div>
            <div className="flex items-center gap-2 text-vinho-700"><HeartPulse className="size-6" /><span className="titulo-serif text-xl font-semibold">CardioCuida</span></div>
            <h1 className="mt-3 text-2xl font-bold">{p.nome}</h1>
            <p className="text-suave">{[idade(p.nascimento) ? `${idade(p.nascimento)} anos` : null, p.plano ? PLANO[p.plano] : null, p.plano_inicio ? `início ${dataCurta(p.plano_inicio)}` : null].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="text-right text-sm text-suave">
            <p className="font-semibold text-tinta">Relatório de acompanhamento</p>
            <p>{dataCurta(de)} a {dataCurta(new Date())}</p>
            <p>Gerado em {dataLonga(new Date())}</p>
          </div>
        </header>

        <section className="mt-6">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-vinho-700">Pressão arterial</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Média", r.mPas ? `${r.mPas}/${r.mPad}` : "—", r.mPas ? classePa(r.mPas, r.mPad!).nome : ""],
              ["Na meta", r.pct != null ? `${r.pct}%` : "—", `meta ${dados.metas.pas}/${dados.metas.pad}`],
              ["Manhã · Noite", `${r.manha} · ${r.noite}`, "médias"],
              ["Medidas", String(r.n), r.sintomas ? `${r.sintomas} com sintoma` : "nenhuma com sintoma"],
            ].map(([a, b, c]) => (
              <div key={a} className="rounded-xl border border-linha p-3"><p className="text-xs text-suave">{a}</p><p className="num text-lg font-bold">{b}</p><p className="text-xs text-suave">{c}</p></div>
            ))}
          </div>
          <div className="mt-4"><GraficoPa dados={dados.pa} metaPas={dados.metas.pas} metaPad={dados.metas.pad} altura={220} /></div>
          {r.maior && <p className="mt-2 text-sm text-suave">Maior valor: <span className="num font-semibold text-tinta">{r.maior.pas}/{r.maior.pad}</span> em {dataCurta(r.maior.medido_em)}.</p>}
        </section>

        <section className="mt-8 grid gap-6 sm:grid-cols-2 print:grid-cols-2">
          <div>
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-vinho-700">Peso</h2>
            <p className="num text-lg font-bold">{num(r.peso1)} kg <span className="text-sm font-medium text-suave">({r.peso0 != null && r.peso1 != null ? `${r.peso1 - r.peso0 > 0 ? "+" : ""}${num(r.peso1 - r.peso0)} kg no período` : "—"})</span></p>
            <GraficoMedida dados={dados.medidas} campo="peso" meta={dados.metas.peso} unidade="kg" altura={160} />
          </div>
          <div>
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-vinho-700">Cintura</h2>
            <p className="num text-lg font-bold">{num(r.cint1, 0)} cm <span className="text-sm font-medium text-suave">({r.cint0 != null && r.cint1 != null ? `${r.cint1 - r.cint0 > 0 ? "+" : ""}${num(r.cint1 - r.cint0, 0)} cm no período` : "—"})</span></p>
            <GraficoMedida dados={dados.medidas} campo="cintura" meta={dados.metas.cintura} unidade="cm" altura={160} />
          </div>
        </section>

        {ultimoLab && (
          <section className="mt-8">
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-vinho-700">Último laboratório · {dataCurta(ultimoLab.data)}</h2>
            <table className="w-full text-sm">
              <tbody>
                {ultimoLab.resultados.map((x) => {
                  const s = situacao(x);
                  return (
                    <tr key={x.id} className="border-b border-linha">
                      <td className="py-1.5">{x.analito}</td>
                      <td className={`num py-1.5 text-right font-semibold ${s === "alto" || s === "baixo" ? "text-atencao" : ""}`}>{x.valor.toLocaleString("pt-BR")} {x.unidade}</td>
                      <td className="py-1.5 pl-3 text-right text-suave">{s === "alto" ? "acima" : s === "baixo" ? "abaixo" : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
        <footer className="mt-10 border-t border-linha pt-4 text-xs text-suave">Valores registrados pelo próprio paciente no app CardioCuida. Este relatório não substitui a avaliação médica. Acompanhamento: Dra. Claudinelli Aguilar · CRM 6781 · RQE 2511.</footer>
      </article>
    </div>
  );
}
