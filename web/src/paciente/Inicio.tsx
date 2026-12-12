import { ArrowRight, CalendarPlus, Check, ChevronRight, Flame, FlaskConical, MessageSquareText, Pill, Scale, Upload, Activity } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { api, classeImc, classePa, diaNum, diaSemana, hora, imc, mesAbrev, num, PLANO, progressoPlano, relativo, useBusca } from "../api";
import { Aviso, Botao, Cartao, Carregando, Delta, Progresso, Selo, cx, useToast } from "../ui";

export interface Resumo {
  paciente: { nome: string; plano: string | null; plano_inicio: string | null; objetivos: string[]; meta_pas: number; meta_pad: number; meta_peso: number | null; altura_cm: number | null; meta_aerobico_min: number };
  ultimaPa: { pas: number; pad: number; pulso: number | null; medido_em: string } | null;
  media7: { pas: number | null; pad: number | null; n: number } | null;
  ultimoPeso: { peso: number; medido_em: string } | null;
  ultimaCintura: { cintura: number; medido_em: string } | null;
  pesoInicial: { peso: number; medido_em: string } | null;
  proxima: { id: string; inicio: string; tipo: string; status: string } | null;
  docNovo: { id: string; titulo: string; data: string } | null;
  exameComentado: { id: string; titulo: string } | null;
  semana: { atividades: { id: string; titulo: string; tipo: string; dias: number[] }[]; feitas: { atividade_id: string; dia: string }[] };
  hoje: string;
  naoLidas: number;
  sequencia: number;
}

const TIPO_CONSULTA: Record<string, string> = { primeira: "Primeira consulta", retorno: "Retorno", avaliacao: "Avaliação", online: "Consulta online" };
const ETAPAS = ["Avaliação", "Metas", "Acompanhamento", "Consolidação"];

export default function Inicio() {
  const { dados: r, recarregar } = useBusca<Resumo>("/api/p/resumo");
  const [q] = useSearchParams();
  const toast = useToast();
  if (!r) return <Carregando />;
  const p = r.paciente;
  const prog = progressoPlano(p.plano, p.plano_inicio);
  const dow = new Date(`${r.hoje}T12:00:00`).getDay();
  const deHoje = r.semana.atividades.filter((a) => a.dias.includes(dow));
  const feitasHoje = deHoje.filter((a) => r.semana.feitas.some((f) => f.atividade_id === a.id && f.dia === r.hoje));
  const faltam = deHoje.filter((a) => !feitasHoje.includes(a));
  const pa = r.ultimaPa;
  const naMeta = pa ? pa.pas <= p.meta_pas && pa.pad <= p.meta_pad : null;
  const variacao = r.ultimoPeso && r.pesoInicial ? r.ultimoPeso.peso - r.pesoInicial.peso : null;
  const vImc = imc(r.ultimoPeso?.peso, p.altura_cm);
  const etapa = prog ? Math.min(3, Math.floor((prog.pct / 100) * 4)) : 0;

  async function confirmar() {
    if (!r?.proxima) return;
    try { await api.post(`/api/p/consultas/${r.proxima.id}/confirmar`); toast("Presença confirmada. Até lá!"); void recarregar(); } catch (e) { toast((e as Error).message, "erro"); }
  }

  return (
    <div className="space-y-5">
      {q.get("bemvindo") && <Aviso tom="ok" titulo="Tudo pronto!">Sua conta foi criada. Comece registrando sua pressão e seu peso de hoje.</Aviso>}

      <section className="animate-subir">
        <h1 className="titulo-serif text-[32px] font-semibold leading-tight text-tinta sm:text-[38px]">Olá, {p.nome.split(" ").slice(0, 2).join(" ")}</h1>
        <p className="mt-1 text-[16px] text-suave">{p.plano ? `${PLANO[p.plano]} · mês ${prog?.mes} de ${prog?.total}` : "Acompanhamento"}{p.objetivos.length ? ` · ${p.objetivos[0]}` : ""}</p>
      </section>

      {prog && (
        <Cartao className="p-5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">Sua jornada CardioFIT</span>
            <span className="text-suave">semana {prog.semana}</span>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {ETAPAS.map((e, i) => (
              <div key={e} className="min-w-0">
                <div className={cx("h-1.5 rounded-full", i < etapa ? "bg-vinho-600" : i === etapa ? "bg-vinho-300" : "bg-vinho-50")} />
                <p className={cx("mt-2 truncate text-[11px] sm:text-xs", i <= etapa ? "font-semibold text-tinta" : "text-apagado", i !== etapa && "max-sm:hidden")} title={e}>{e}</p>
              </div>
            ))}
          </div>
        </Cartao>
      )}

      {r.proxima && (
        <div className="relative overflow-hidden rounded-cartao bg-vinho-600 p-5 text-white shadow-[0_16px_32px_-16px_rgb(119_9_51/0.6)]">
          <div className="pointer-events-none absolute -right-10 -top-16 size-48 rounded-full bg-white/10" />
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 px-3.5 py-2 text-center leading-none">
              <p className="text-xs font-bold uppercase tracking-wide">{mesAbrev(r.proxima.inicio)}</p>
              <p className="mt-1 text-[28px] font-bold">{diaNum(r.proxima.inicio)}</p>
            </div>
            <div className="min-w-0">
              <p className="text-sm text-white/75">Próxima consulta</p>
              <p className="text-[17px] font-semibold first-letter:uppercase">{diaSemana(r.proxima.inicio)}, {hora(r.proxima.inicio)} · {TIPO_CONSULTA[r.proxima.tipo]}</p>
              {r.proxima.status === "confirmada" && <p className="mt-1 flex items-center gap-1 text-sm text-white/85"><Check className="size-4" />Presença confirmada</p>}
            </div>
          </div>
          <div className="relative mt-4 flex flex-wrap gap-2">
            {r.proxima.status === "agendada" && <Botao variante="claro" tamanho="sm" onClick={confirmar}>Confirmar presença</Botao>}
            <a href={`/api/p/consultas/${r.proxima.id}/ics`} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/30 px-4 text-sm font-semibold hover:bg-white/10"><CalendarPlus className="size-4" />Pôr no calendário</a>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Link to="/app/registros" className="group">
          <Cartao className="h-full p-4 transition group-hover:shadow-alta">
            <p className="text-sm text-suave">Pressão arterial</p>
            {pa ? (
              <>
                <p className="num mt-1 text-[28px] font-bold leading-none tracking-tight">{pa.pas}/{pa.pad}</p>
                <p className="mt-1.5 text-xs text-suave">mmHg · {relativo(pa.medido_em)}</p>
                <Selo tom={naMeta ? "ok" : "atencao"} className="mt-2.5">{naMeta ? "Na meta" : "Acima da meta"}</Selo>
              </>
            ) : <p className="mt-2 text-sm text-suave">Nenhum registro ainda</p>}
          </Cartao>
        </Link>
        <Link to="/app/registros?aba=medidas" className="group">
          <Cartao className="h-full p-4 transition group-hover:shadow-alta">
            <p className="text-sm text-suave">Peso · cintura</p>
            {r.ultimoPeso ? (
              <>
                <p className="num mt-1 text-[28px] font-bold leading-none tracking-tight">{num(r.ultimoPeso.peso)} <span className="text-base font-semibold">kg</span></p>
                <p className="mt-1.5 text-xs text-suave">{r.ultimaCintura ? `Cintura ${num(r.ultimaCintura.cintura, 0)} cm · ` : ""}{relativo(r.ultimoPeso.medido_em)}</p>
                {variacao != null && <p className="mt-2.5 text-xs"><Delta valor={variacao} unidade=" kg" /> <span className="text-suave">desde o início</span></p>}
              </>
            ) : <p className="mt-2 text-sm text-suave">Nenhum registro ainda</p>}
          </Cartao>
        </Link>
      </div>

      <Link to="/app/atividades" className="block">
        <Cartao className="p-5 transition hover:shadow-alta">
          <div className="flex items-center justify-between">
            <p className="font-semibold">Atividades de hoje</p>
            <p className="text-[15px] font-semibold text-vinho-600">{feitasHoje.length} de {deHoje.length}</p>
          </div>
          <Progresso valor={feitasHoje.length} max={deHoje.length || 1} className="mt-3" />
          <p className="mt-3 text-[15px] text-suave">{deHoje.length === 0 ? "Nada combinado para hoje." : faltam.length ? `Falta: ${faltam.map((a) => a.titulo.toLowerCase()).join(" · ")}` : "Tudo feito hoje. Parabéns!"}</p>
        </Cartao>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Link to="/app/registros" className="flex h-16 items-center justify-center gap-2.5 rounded-2xl bg-vinho-50 font-semibold text-vinho-700 transition hover:bg-vinho-100"><Activity className="size-5" />Registrar PA e peso</Link>
        <Link to="/app/exames?enviar=1" className="flex h-16 items-center justify-center gap-2.5 rounded-2xl bg-vinho-50 font-semibold text-vinho-700 transition hover:bg-vinho-100"><Upload className="size-5" />Enviar exame</Link>
      </div>

      {r.docNovo && (
        <Link to="/app/receitas" className="flex items-center gap-3 rounded-2xl border border-[#f1dcb9] bg-atencao-fundo p-4 transition hover:brightness-[0.98]">
          <Pill className="size-5 shrink-0 text-atencao" />
          <span className="flex-1 text-[15px] text-[#7a4708]"><strong>{r.docNovo.titulo}</strong> disponível. Toque para ver.</span>
          <ChevronRight className="size-5 text-atencao" />
        </Link>
      )}
      {r.exameComentado && (
        <Link to="/app/exames" className="flex items-center gap-3 rounded-2xl border border-linha bg-papel p-4 transition hover:shadow-suave">
          <MessageSquareText className="size-5 shrink-0 text-vinho-600" />
          <span className="flex-1 text-[15px]">A Dra. comentou seus <strong>{r.exameComentado.titulo.toLowerCase()}</strong>.</span>
          <ChevronRight className="size-5 text-suave" />
        </Link>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Cartao className="flex items-center gap-3 p-4">
          <div className="grid size-11 place-items-center rounded-xl bg-[#fdeee2] text-[#c2571a]"><Flame className="size-5" /></div>
          <div><p className="num text-xl font-bold">{r.sequencia} {r.sequencia === 1 ? "dia" : "dias"}</p><p className="text-xs text-suave">registrando seguido</p></div>
        </Cartao>
        <Cartao className="flex items-center gap-3 p-4">
          <div className="grid size-11 place-items-center rounded-xl bg-vinho-50 text-vinho-600"><Activity className="size-5" /></div>
          <div><p className="num text-xl font-bold">{r.media7?.pas ? `${r.media7.pas}/${r.media7.pad}` : "—"}</p><p className="text-xs text-suave">{r.media7?.pas ? classePa(r.media7.pas, r.media7.pad ?? 0).nome.toLowerCase() : "média de 7 dias"}</p></div>
        </Cartao>
        <Cartao className="flex items-center gap-3 p-4">
          <div className="grid size-11 place-items-center rounded-xl bg-vinho-50 text-vinho-600"><Scale className="size-5" /></div>
          <div><p className="num text-xl font-bold">{vImc ? num(vImc) : "—"}</p><p className="text-xs text-suave">{vImc ? `IMC · ${classeImc(vImc).toLowerCase()}` : "IMC"}</p></div>
        </Cartao>
      </div>

      <Link to="/app/evolucao" className="flex items-center justify-between rounded-2xl border border-linha bg-papel p-4 font-semibold transition hover:shadow-suave">
        <span className="flex items-center gap-3"><FlaskConical className="size-5 text-vinho-600" />Ver minha evolução completa</span>
        <ArrowRight className="size-5 text-vinho-600" />
      </Link>

      <p className="px-2 pt-2 text-center text-sm leading-relaxed text-suave">Sentiu dor no peito, falta de ar ou tontura? Não espere pelo app: procure um pronto-socorro ou ligue <strong className="text-tinta">192</strong>.</p>
    </div>
  );
}
