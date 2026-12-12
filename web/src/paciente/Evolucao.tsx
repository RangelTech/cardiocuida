import { CalendarDays, FileText, FlaskConical, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { classePa, dataLonga, num, useBusca } from "../api";
import { GraficoMedida, GraficoPa, LegendaPa, type PontoPa } from "../graficos";
import { Cartao, Carregando, Delta, Pilula, cx } from "../ui";

interface Saude { pa: PontoPa[]; medidas: { medido_em: string; peso: number | null; cintura: number | null }[]; metas: { pas: number; pad: number; peso: number | null; cintura: number | null } }
interface Marco { tipo: "consulta" | "documento" | "exame"; titulo: string; detalhe: string | null; em: string }
const ICONE = { consulta: CalendarDays, documento: FileText, exame: FlaskConical };

function mediaMensal(pa: PontoPa[]) {
  const m = new Map<string, { s: number; d: number; n: number }>();
  for (const p of pa) {
    const k = p.medido_em.slice(0, 7);
    const a = m.get(k) ?? { s: 0, d: 0, n: 0 };
    a.s += p.pas; a.d += p.pad; a.n++;
    m.set(k, a);
  }
  return [...m.entries()].map(([mes, a]) => ({ mes, pas: Math.round(a.s / a.n), pad: Math.round(a.d / a.n), n: a.n }));
}

export default function Evolucao() {
  const { dados } = useBusca<Saude>("/api/p/saude?dias=365");
  const { dados: tempo } = useBusca<Marco[]>("/api/p/linha-do-tempo");
  const [filtro, setFiltro] = useState<"todos" | Marco["tipo"]>("todos");

  const meses = useMemo(() => (dados ? mediaMensal(dados.pa) : []), [dados]);
  const pesos = dados?.medidas.filter((m) => m.peso != null) ?? [];
  const cint = dados?.medidas.filter((m) => m.cintura != null) ?? [];
  const varPeso = pesos.length > 1 ? pesos.at(-1)!.peso! - pesos[0]!.peso! : null;
  const varCint = cint.length > 1 ? cint.at(-1)!.cintura! - cint[0]!.cintura! : null;
  const varPas = meses.length > 1 ? meses.at(-1)!.pas - meses[0]!.pas : null;
  const marcos = (tempo ?? []).filter((m) => (filtro === "todos" || m.tipo === filtro) && new Date(m.em) <= new Date(Date.now() + 60 * 86400e3));

  if (!dados) return <Carregando />;
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="titulo-serif text-[32px] font-semibold leading-tight">Sua evolução</h1>
          <p className="mt-1 text-suave">Os últimos 12 meses, mês a mês.</p>
        </div>
        <Link to="/app/relatorio" className="flex h-11 shrink-0 items-center gap-2 rounded-full border border-linha bg-papel px-4 text-[15px] font-semibold hover:border-vinho-300"><Printer className="size-4" />Relatório</Link>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { r: "Pressão (média)", v: meses.at(-1) ? `${meses.at(-1)!.pas}/${meses.at(-1)!.pad}` : "—", d: <Delta valor={varPas} unidade=" mmHg" casas={0} /> },
          { r: "Peso", v: pesos.at(-1) ? `${num(pesos.at(-1)!.peso)} kg` : "—", d: <Delta valor={varPeso} unidade=" kg" /> },
          { r: "Cintura", v: cint.at(-1) ? `${num(cint.at(-1)!.cintura, 0)} cm` : "—", d: <Delta valor={varCint} unidade=" cm" casas={0} /> },
        ].map((k) => (
          <Cartao key={k.r} className="p-4">
            <p className="text-xs text-suave sm:text-sm">{k.r}</p>
            <p className="num mt-1 text-lg font-bold sm:text-2xl">{k.v}</p>
            <div className="mt-1 text-xs sm:text-sm">{k.d}<span className="text-suave"> desde o início</span></div>
          </Cartao>
        ))}
      </div>

      <Cartao className="p-5">
        <p className="font-semibold">Pressão arterial</p>
        <div className="mt-3"><GraficoPa dados={dados.pa} metaPas={dados.metas.pas} metaPad={dados.metas.pad} /></div>
        <div className="mt-2"><LegendaPa /></div>
        {meses.length > 0 && (
          <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {meses.slice(-6).map((m) => {
              const c = classePa(m.pas, m.pad);
              return (
                <div key={m.mes} className="rounded-2xl bg-creme px-3 py-2.5 text-center">
                  <p className="text-xs capitalize text-suave">{new Date(`${m.mes}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</p>
                  <p className={cx("num font-semibold", c.tom === "ok" ? "text-ok" : c.tom === "atencao" ? "text-atencao" : c.tom === "perigo" ? "text-perigo" : "")}>{m.pas}/{m.pad}</p>
                  <p className="text-[11px] text-suave">{m.n} medidas</p>
                </div>
              );
            })}
          </div>
        )}
      </Cartao>

      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao className="p-5"><p className="font-semibold">Peso</p><div className="mt-3"><GraficoMedida dados={dados.medidas} campo="peso" meta={dados.metas.peso} unidade="kg" /></div></Cartao>
        <Cartao className="p-5"><p className="font-semibold">Cintura</p><div className="mt-3"><GraficoMedida dados={dados.medidas} campo="cintura" meta={dados.metas.cintura} unidade="cm" /></div></Cartao>
      </div>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-suave">Linha do tempo</h2>
          <div className="flex gap-1.5 overflow-x-auto">
            {([["todos", "Tudo"], ["consulta", "Consultas"], ["exame", "Exames"], ["documento", "Documentos"]] as const).map(([id, n]) => <Pilula key={id} ativo={filtro === id} onClick={() => setFiltro(id)}>{n}</Pilula>)}
          </div>
        </div>
        <Cartao className="p-5">
          {!tempo ? <Carregando /> : marcos.length === 0 ? <p className="text-suave">Nada por aqui.</p> : (
            <ol className="relative space-y-5 border-l-2 border-linha pl-6">
              {marcos.map((m, i) => {
                const I = ICONE[m.tipo];
                const futuro = new Date(m.em) > new Date();
                return (
                  <li key={i} className="relative">
                    <span className={cx("absolute -left-[37px] grid size-7 place-items-center rounded-full ring-4 ring-papel", futuro ? "bg-magenta text-white" : "bg-vinho-100 text-vinho-700")}><I className="size-3.5" /></span>
                    <p className="font-semibold">{m.titulo}{futuro && <span className="ml-2 text-sm font-medium text-magenta">agendada</span>}</p>
                    <p className="text-sm text-suave">{dataLonga(m.em)}</p>
                  </li>
                );
              })}
            </ol>
          )}
        </Cartao>
      </section>
    </div>
  );
}
