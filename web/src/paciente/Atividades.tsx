import { Check, ChevronLeft, ChevronRight, Dumbbell, Footprints, Salad, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { api, dataCurta, somarDias, useBusca } from "../api";
import { BarrasSemana } from "../graficos";
import { Cartao, Carregando, Progresso, Vazio, cx, useToast } from "../ui";

interface Atividade { id: string; titulo: string; detalhe: string | null; tipo: string; minutos: number | null; dias: number[] }
interface Semana {
  semana: string; hoje: string; atividades: Atividade[]; feitas: { atividade_id: string; dia: string; minutos: number | null }[];
  meta_aerobico_min: number | null; historico: { semana: string; minutos: number }[]; objetivos: string[] | null; plano: string | null;
}
const LETRA = ["S", "T", "Q", "Q", "S", "S", "D"];
const ICONE: Record<string, typeof Footprints> = { aerobico: Footprints, forca: Dumbbell, alimentacao: Salad };
/** dias[] usa 0 = domingo; a grade começa na segunda. */
const dowDe = (i: number) => (i + 1) % 7;

export default function Atividades() {
  const [semana, setSemana] = useState<string | null>(null);
  const { dados, setDados } = useBusca<Semana>(`/api/p/atividades${semana ? `?semana=${semana}` : ""}`);
  const toast = useToast();

  const feitoSet = useMemo(() => new Set((dados?.feitas ?? []).map((f) => `${f.atividade_id}|${f.dia}`)), [dados]);
  const dias = useMemo(() => (dados ? Array.from({ length: 7 }, (_, i) => somarDias(dados.semana, i)) : []), [dados]);

  const progresso = useMemo(() => {
    if (!dados) return { feitas: 0, previstas: 0, aerobico: 0 };
    let previstas = 0, feitas = 0, aerobico = 0;
    for (const a of dados.atividades) dias.forEach((d, i) => {
      if (!a.dias.includes(dowDe(i))) return;
      previstas++;
      if (feitoSet.has(`${a.id}|${d}`)) { feitas++; if (a.tipo === "aerobico") aerobico += a.minutos ?? 0; }
    });
    return { feitas, previstas, aerobico };
  }, [dados, dias, feitoSet]);

  async function alternar(a: Atividade, dia: string) {
    if (!dados || dia > dados.hoje) return;
    const chave = `${a.id}|${dia}`;
    const feito = !feitoSet.has(chave);
    setDados({ ...dados, feitas: feito ? [...dados.feitas, { atividade_id: a.id, dia, minutos: a.minutos }] : dados.feitas.filter((f) => `${f.atividade_id}|${f.dia}` !== chave) });
    try {
      await api.post(`/api/p/atividades/${a.id}/feito`, { dia, feito });
      if (feito && dia === dados.hoje) toast(`${a.titulo}: feito!`);
    } catch (x) { toast((x as Error).message, "erro"); }
  }

  if (!dados) return <Carregando />;
  const meta = dados.meta_aerobico_min ?? 150;
  const ehSemanaAtual = dados.hoje >= dados.semana && dados.hoje <= somarDias(dados.semana, 6);
  const hojeIdx = dias.indexOf(dados.hoje);
  const deHoje = dados.atividades.filter((a) => hojeIdx >= 0 && a.dias.includes(dowDe(hojeIdx)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="titulo-serif text-[32px] font-semibold leading-tight">Atividades</h1>
        <p className="mt-1 text-suave">O que a Dra. combinou com você. Marque quando fizer.</p>
      </div>

      <Cartao className="p-5">
        <div className="flex items-center justify-between">
          <button onClick={() => setSemana(somarDias(dados.semana, -7))} className="grid size-10 place-items-center rounded-full hover:bg-creme-escuro" aria-label="Semana anterior"><ChevronLeft className="size-5" /></button>
          <div className="text-center">
            <p className="font-semibold">{ehSemanaAtual ? "Esta semana" : `Semana de ${dataCurta(dados.semana)}`}</p>
            <p className="text-sm text-suave">{dataCurta(dados.semana)} a {dataCurta(somarDias(dados.semana, 6))}</p>
          </div>
          <button onClick={() => setSemana(somarDias(dados.semana, 7))} disabled={ehSemanaAtual} className="grid size-10 place-items-center rounded-full hover:bg-creme-escuro disabled:opacity-30" aria-label="Próxima semana"><ChevronRight className="size-5" /></button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-suave">Combinado da semana</p>
            <p className="num mt-0.5 text-2xl font-bold">{progresso.feitas}<span className="text-base font-medium text-suave">/{progresso.previstas}</span></p>
            <Progresso className="mt-2" valor={progresso.feitas} max={progresso.previstas || 1} />
          </div>
          <div>
            <p className="text-sm text-suave">Aeróbico</p>
            <p className="num mt-0.5 text-2xl font-bold">{progresso.aerobico}<span className="text-base font-medium text-suave">/{meta} min</span></p>
            <Progresso className="mt-2" valor={progresso.aerobico} max={meta} cor={progresso.aerobico >= meta ? "bg-ok" : "bg-vinho-600"} />
          </div>
        </div>
      </Cartao>

      {ehSemanaAtual && deHoje.length > 0 && (
        <section>
          <h2 className="mb-3 px-1 text-sm font-semibold uppercase tracking-wider text-suave">Hoje</h2>
          <div className="space-y-2.5">
            {deHoje.map((a) => {
              const feito = feitoSet.has(`${a.id}|${dados.hoje}`);
              const I = ICONE[a.tipo] ?? Sparkles;
              return (
                <button key={a.id} onClick={() => alternar(a, dados.hoje)} aria-pressed={feito} className={cx("flex w-full items-center gap-4 rounded-cartao border px-5 py-4 text-left transition", feito ? "border-ok/30 bg-ok-fundo" : "border-linha bg-papel hover:border-vinho-200")}>
                  <span className={cx("grid size-11 shrink-0 place-items-center rounded-xl", feito ? "bg-ok text-white" : "bg-creme-escuro text-vinho-700")}>{feito ? <Check className="size-6" strokeWidth={2.6} /> : <I className="size-5" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cx("block font-semibold", feito && "text-ok")}>{a.titulo}</span>
                    {a.detalhe && <span className="block text-sm text-suave">{a.detalhe}</span>}
                  </span>
                  {a.minutos && <span className="num shrink-0 text-sm text-suave">{a.minutos} min</span>}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {dados.atividades.length === 0 ? (
        <Vazio icone={<Footprints className="size-8" />} titulo="Sem atividades combinadas" texto="A Dra. define suas atividades na consulta." />
      ) : (
        <Cartao className="p-4 sm:p-5">
          <p className="mb-4 font-semibold">Semana inteira</p>
          <table className="w-full table-fixed">
            <thead>
              <tr>
                <th className="pb-2 text-left text-sm font-medium text-suave">Atividade</th>
                {dias.map((d, i) => <th key={d} className={cx("w-8 pb-2 text-center text-sm font-medium sm:w-10", d === dados.hoje ? "text-vinho-700" : "text-suave")}>{LETRA[i]}<span className="block text-[11px] font-normal">{d.slice(8)}</span></th>)}
              </tr>
            </thead>
            <tbody>
              {dados.atividades.map((a) => (
                <tr key={a.id} className="border-t border-linha">
                  <td className="py-3 pr-2"><p className="break-words text-[15px] font-medium leading-snug">{a.titulo}</p>{a.minutos && <p className="text-xs text-suave">{a.minutos} min</p>}</td>
                  {dias.map((d, i) => {
                    const previsto = a.dias.includes(dowDe(i));
                    const feito = feitoSet.has(`${a.id}|${d}`);
                    const futuro = d > dados.hoje;
                    return (
                      <td key={d} className="py-3 text-center">
                        {previsto || feito ? (
                          <button onClick={() => alternar(a, d)} disabled={futuro} aria-label={`${a.titulo} em ${dataCurta(d)}: ${feito ? "feito" : "não feito"}`} className={cx("mx-auto grid size-7 place-items-center rounded-full border-2 transition sm:size-8", feito ? "border-ok bg-ok text-white" : futuro ? "border-dashed border-linha" : d < dados.hoje ? "border-atencao/40 hover:border-vinho-400" : "border-vinho-300 hover:border-vinho-500")}>
                            {feito && <Check className="size-4" strokeWidth={3} />}
                          </button>
                        ) : <span className="mx-auto block size-1.5 rounded-full bg-linha" />}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Cartao>
      )}

      <Cartao className="p-5">
        <p className="font-semibold">Aeróbico nas últimas 12 semanas</p>
        <p className="mb-3 text-sm text-suave">Meta: {meta} minutos por semana</p>
        <BarrasSemana dados={dados.historico} meta={meta} />
      </Cartao>
    </div>
  );
}
