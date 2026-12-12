import { CalendarPlus, ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api, dataCurta, diaSemana, hojeIso, hora, somarDias, useBusca } from "../api";
import { TIPO_CONSULTA } from "../paciente/Consultas";
import { Abas, Aviso, Botao, Campo, Cartao, Carregando, Escolha, Modal, Selo, Vazio, cx, useToast } from "../ui";
import { Cabecalho } from "./comum";

interface ConsultaE { id: string; inicio: string; duracao_min: number; tipo: string; status: string; observacao: string | null; paciente_id: string; nome: string; plano: string | null; celular: string | null }
export const STATUS_E: Record<string, { nome: string; tom: "ok" | "atencao" | "neutro" | "perigo" | "marca" }> = {
  agendada: { nome: "A confirmar", tom: "atencao" }, confirmada: { nome: "Confirmada", tom: "ok" }, realizada: { nome: "Realizada", tom: "marca" },
  faltou: { nome: "Faltou", tom: "perigo" }, cancelada: { nome: "Cancelada", tom: "neutro" },
};
const segunda = (d: string) => { const w = new Date(`${d}T12:00:00Z`).getUTCDay(); return somarDias(d, w === 0 ? -6 : 1 - w); };

export function NovaConsulta({ aberto, onFechar, onCriada, pacienteId }: { aberto: boolean; onFechar: () => void; onCriada: () => void; pacienteId?: string }) {
  const { dados: pacientes } = useBusca<{ id: string; nome: string; ativo: boolean }[]>(aberto && !pacienteId ? "/api/e/pacientes" : null);
  const [f, setF] = useState({ paciente_id: pacienteId ?? "", dia: somarDias(hojeIso(), 1), hora: "09:00", tipo: "retorno", duracao_min: "50", observacao: "" });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const toast = useToast();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const pid = pacienteId ?? f.paciente_id;
    if (!pid) return setErro("Escolha o paciente.");
    setSalvando(true); setErro(null);
    try {
      await api.post("/api/e/consultas", { paciente_id: pid, inicio: `${f.dia}T${f.hora}:00-03:00`, tipo: f.tipo, duracao_min: Number(f.duracao_min), observacao: f.observacao || null });
      toast("Consulta agendada. O paciente foi avisado no app.");
      onCriada();
      onFechar();
    } catch (x) { setErro((x as Error).message); } finally { setSalvando(false); }
  }
  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Agendar consulta">
      <form onSubmit={salvar} className="space-y-4">
        {!pacienteId && (
          <Escolha rotulo="Paciente" value={f.paciente_id} onChange={set("paciente_id")}>
            <option value="">Escolha…</option>
            {(pacientes ?? []).filter((p) => p.ativo).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </Escolha>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Dia" type="date" min={hojeIso()} value={f.dia} onChange={set("dia")} />
          <Campo rotulo="Horário" type="time" step={600} value={f.hora} onChange={set("hora")} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Escolha rotulo="Tipo" value={f.tipo} onChange={set("tipo")}>{Object.entries(TIPO_CONSULTA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Escolha>
          <Escolha rotulo="Duração" value={f.duracao_min} onChange={set("duracao_min")}>{["30", "40", "50", "60", "90"].map((m) => <option key={m} value={m}>{m} min</option>)}</Escolha>
        </div>
        <Campo rotulo="Observação para o paciente (opcional)" value={f.observacao} onChange={set("observacao")} placeholder="Ex.: trazer os exames em jejum" maxLength={300} />
        {erro && <Aviso tom="perigo">{erro}</Aviso>}
        <Botao type="submit" className="w-full" tamanho="lg" carregando={salvando} icone={<CalendarPlus className="size-5" />}>Agendar e avisar</Botao>
      </form>
    </Modal>
  );
}

export default function Agenda() {
  const [modo, setModo] = useState<"semana" | "lista">("semana");
  const [ini, setIni] = useState(segunda(hojeIso()));
  const fim = modo === "semana" ? somarDias(ini, 5) : somarDias(ini, 27);
  const { dados, recarregar } = useBusca<ConsultaE[]>(`/api/e/consultas?de=${ini}&ate=${fim}`);
  const [nova, setNova] = useState(false);
  const toast = useToast();
  const hoje = hojeIso();
  const dias = useMemo(() => Array.from({ length: 6 }, (_, i) => somarDias(ini, i)), [ini]);
  const porDia = useMemo(() => {
    const m = new Map<string, ConsultaE[]>();
    for (const k of dados ?? []) {
      const d = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(k.inicio));
      m.set(d, [...(m.get(d) ?? []), k]);
    }
    return m;
  }, [dados]);
  const resumo = useMemo(() => {
    const l = dados ?? [];
    return { total: l.filter((k) => k.status !== "cancelada").length, conf: l.filter((k) => k.status === "confirmada").length, aconf: l.filter((k) => k.status === "agendada").length };
  }, [dados]);

  async function status(k: ConsultaE, s: string) {
    try { await api.patch(`/api/e/consultas/${k.id}`, { status: s }); toast(`${k.nome.split(" ")[0]}: ${STATUS_E[s]?.nome.toLowerCase()}.`); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); }
  }
  const lembrete = (k: ConsultaE) => `https://api.whatsapp.com/send?phone=55${(k.celular ?? "").replace(/\D/g, "")}&text=${encodeURIComponent(`Olá, ${k.nome.split(" ")[0]}! Lembrando da sua consulta com a Dra. Claudinelli ${diaSemana(k.inicio)}, ${dataCurta(k.inicio)}, às ${hora(k.inicio)}. Pode confirmar pelo app CardioCuida.`)}`;

  const CartaoConsulta = ({ k, compacto }: { k: ConsultaE; compacto?: boolean }) => (
    <div className={cx("rounded-2xl border bg-white p-3 transition hover:shadow-suave", k.status === "cancelada" ? "border-linha opacity-60" : k.status === "confirmada" ? "border-ok/30" : "border-linha")}>
      {compacto ? (
        <div className="min-w-0">
          <p className="num whitespace-nowrap text-sm font-semibold text-vinho-700">{hora(k.inicio)} <span className="font-normal text-suave">· {k.duracao_min} min</span></p>
          <Link to={`/painel/pacientes/${k.paciente_id}`} className="mt-0.5 block font-semibold leading-snug hover:underline" title={k.nome}>{k.nome.split(" ").slice(0, 2).join(" ")}</Link>
          <p className="text-xs text-suave">{TIPO_CONSULTA[k.tipo]}</p>
          <div className="mt-1.5"><Selo tom={STATUS_E[k.status]?.tom}>{STATUS_E[k.status]?.nome}</Selo></div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="num text-sm font-semibold text-vinho-700">{hora(k.inicio)} <span className="font-normal text-suave">· {k.duracao_min} min</span></p>
            <Link to={`/painel/pacientes/${k.paciente_id}`} className="block truncate font-semibold hover:underline">{k.nome}</Link>
            <p className="text-xs text-suave">{TIPO_CONSULTA[k.tipo]}</p>
          </div>
          <Selo tom={STATUS_E[k.status]?.tom}>{STATUS_E[k.status]?.nome}</Selo>
        </div>
      )}
      {!compacto && k.observacao && <p className="mt-2 text-sm text-suave">{k.observacao}</p>}
      {["agendada", "confirmada"].includes(k.status) && (
        <div className="mt-2.5 flex flex-wrap gap-1">
          {k.status === "agendada" && <button onClick={() => status(k, "confirmada")} className="rounded-full bg-ok-fundo px-2.5 py-1 text-xs font-semibold text-ok hover:brightness-95">Confirmar</button>}
          {k.inicio < new Date().toISOString() ? (
            <>
              <button onClick={() => status(k, "realizada")} className="rounded-full bg-vinho-50 px-2.5 py-1 text-xs font-semibold text-vinho-700">Realizada</button>
              <button onClick={() => status(k, "faltou")} className="rounded-full bg-perigo-fundo px-2.5 py-1 text-xs font-semibold text-perigo">Faltou</button>
            </>
          ) : <button onClick={() => status(k, "cancelada")} className="rounded-full px-2.5 py-1 text-xs font-semibold text-suave hover:bg-creme-escuro">Cancelar</button>}
          {k.celular && <a href={lembrete(k)} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-[#1f8f4e] hover:bg-ok-fundo"><MessageCircle className="size-3.5" />Lembrar</a>}
        </div>
      )}
    </div>
  );

  return (
    <div>
      <Cabecalho titulo="Agenda" subtitulo={`${dataCurta(ini)} a ${dataCurta(fim)} · ${resumo.total} consultas · ${resumo.conf} confirmadas · ${resumo.aconf} a confirmar`} acoes={<Botao icone={<CalendarPlus className="size-4" />} onClick={() => setNova(true)}>Agendar</Botao>} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button onClick={() => setIni(somarDias(ini, modo === "semana" ? -7 : -28))} className="grid size-10 place-items-center rounded-full border border-linha bg-white hover:border-vinho-300" aria-label="Anterior"><ChevronLeft className="size-5" /></button>
          <button onClick={() => setIni(segunda(hoje))} className="h-10 rounded-full border border-linha bg-white px-4 text-sm font-semibold hover:border-vinho-300">Hoje</button>
          <button onClick={() => setIni(somarDias(ini, modo === "semana" ? 7 : 28))} className="grid size-10 place-items-center rounded-full border border-linha bg-white hover:border-vinho-300" aria-label="Próxima"><ChevronRight className="size-5" /></button>
        </div>
        <Abas valor={modo} onChange={setModo} opcoes={[{ id: "semana", nome: "Semana" }, { id: "lista", nome: "4 semanas" }]} />
      </div>

      {!dados ? <Carregando /> : modo === "semana" ? (
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          {dias.map((d) => (
            <div key={d} className={cx("min-h-[180px] rounded-cartao border p-3", d === hoje ? "border-vinho-300 bg-vinho-50/40" : "border-linha bg-creme/50")}>
              <p className={cx("mb-3 flex items-baseline gap-1.5 px-1", d === hoje && "text-vinho-700")}><span className="text-sm font-semibold first-letter:uppercase">{diaSemana(`${d}T12:00:00`).split("-")[0]}</span><span className="num text-sm text-suave">{dataCurta(d)}</span></p>
              <div className="space-y-2">
                {(porDia.get(d) ?? []).map((k) => <CartaoConsulta key={k.id} k={k} compacto />)}
                {!(porDia.get(d) ?? []).length && <p className="px-1 text-sm text-apagado">Livre</p>}
              </div>
            </div>
          ))}
        </div>
      ) : dados.length === 0 ? <Cartao><Vazio titulo="Nada no período" /></Cartao> : (
        <div className="space-y-5">
          {[...porDia.entries()].map(([d, l]) => (
            <section key={d}>
              <h2 className={cx("mb-2 px-1 text-sm font-semibold first-letter:uppercase", d === hoje ? "text-vinho-700" : "text-suave")}>{diaSemana(`${d}T12:00:00`)}, {dataCurta(d)}</h2>
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{l.map((k) => <CartaoConsulta key={k.id} k={k} />)}</div>
            </section>
          ))}
        </div>
      )}
      <NovaConsulta aberto={nova} onFechar={() => setNova(false)} onCriada={() => void recarregar()} />
    </div>
  );
}
