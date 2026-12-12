import { CalendarCheck, CalendarDays, CalendarPlus, MapPin, MessageCircle } from "lucide-react";
import { api, dataLonga, diaNum, diaSemana, hora, mesAbrev, useBusca } from "../api";
import { linkWhats } from "../site/conteudo";
import { Botao, Cartao, Carregando, Selo, Vazio, useToast } from "../ui";

interface Consulta { id: string; inicio: string; duracao_min: number; tipo: string; status: string; observacao: string | null }
export const TIPO_CONSULTA: Record<string, string> = { primeira: "Primeira consulta", retorno: "Retorno", avaliacao: "Avaliação", online: "Consulta online" };
const STATUS: Record<string, { nome: string; tom: "ok" | "marca" | "neutro" | "perigo" | "atencao" }> = {
  agendada: { nome: "Aguardando confirmação", tom: "atencao" }, confirmada: { nome: "Confirmada", tom: "ok" },
  realizada: { nome: "Realizada", tom: "neutro" }, faltou: { nome: "Não compareceu", tom: "perigo" }, cancelada: { nome: "Cancelada", tom: "neutro" },
};

export default function Consultas() {
  const { dados, recarregar } = useBusca<Consulta[]>("/api/p/consultas");
  const { dados: cfg } = useBusca<{ endereco?: string; cidade?: string; mapa_url?: string; horarios?: string }>("/api/publico/config");
  const toast = useToast();
  if (!dados) return <Carregando />;
  const agora = new Date().toISOString();
  const futuras = dados.filter((c) => c.inicio > agora && ["agendada", "confirmada"].includes(c.status));
  const passadas = dados.filter((c) => !futuras.includes(c)).reverse();
  const endereco = cfg?.endereco || cfg?.cidade || "Goiânia - GO";

  async function confirmar(id: string) {
    try { await api.post(`/api/p/consultas/${id}/confirmar`); toast("Presença confirmada."); void recarregar(); } catch (x) { toast((x as Error).message, "erro"); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="titulo-serif text-[32px] font-semibold leading-tight">Consultas</h1>
        <p className="mt-1 text-suave">Próximas datas e histórico.</p>
      </div>

      {futuras.length === 0 ? (
        <Vazio icone={<CalendarDays className="size-8" />} titulo="Nenhuma consulta marcada" texto="Fale com a equipe para agendar seu retorno." acao={<a href={linkWhats("Olá! Gostaria de agendar meu retorno.")} target="_blank" rel="noreferrer"><Botao icone={<MessageCircle className="size-5" />}>Agendar pelo WhatsApp</Botao></a>} />
      ) : futuras.map((c, i) => (
        <Cartao key={c.id} className={i === 0 ? "overflow-hidden ring-2 ring-vinho-200" : "overflow-hidden"}>
          <div className="flex gap-4 p-5">
            <div className="grid w-16 shrink-0 place-items-center rounded-2xl bg-vinho-600 py-2 text-white">
              <span className="text-xs uppercase tracking-wider opacity-80">{mesAbrev(c.inicio)}</span>
              <span className="num text-[28px] font-bold leading-none">{diaNum(c.inicio)}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold">{TIPO_CONSULTA[c.tipo] ?? c.tipo}</p>
              <p className="first-letter:uppercase text-suave">{diaSemana(c.inicio)}, {hora(c.inicio)} · {c.duracao_min} min</p>
              <Selo className="mt-2" tom={STATUS[c.status]?.tom}>{STATUS[c.status]?.nome}</Selo>
            </div>
          </div>
          {c.observacao && <p className="mx-5 mb-4 rounded-2xl bg-creme px-4 py-3 text-[15px]">{c.observacao}</p>}
          <div className="flex flex-wrap gap-2 border-t border-linha bg-creme/50 px-5 py-4">
            {c.status === "agendada" && <Botao tamanho="sm" icone={<CalendarCheck className="size-4" />} onClick={() => confirmar(c.id)}>Confirmar presença</Botao>}
            <a href={`/api/p/consultas/${c.id}/ics`} className="inline-flex h-10 items-center gap-2 rounded-full border border-linha bg-papel px-4 text-sm font-semibold hover:border-vinho-300"><CalendarPlus className="size-4" />Pôr na agenda</a>
            <a href={linkWhats(`Olá! Preciso remarcar minha consulta de ${dataLonga(c.inicio)}.`)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-vinho-700 hover:bg-vinho-50">Remarcar</a>
          </div>
        </Cartao>
      ))}

      <Cartao className="flex items-center gap-4 p-5">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-creme-escuro text-vinho-700"><MapPin className="size-6" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Local do atendimento</p>
          <p className="text-sm text-suave">{endereco}</p>
        </div>
        <a href={cfg?.mapa_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Dra. Claudinelli Aguilar ${endereco}`)}`} target="_blank" rel="noreferrer" className="shrink-0 font-semibold text-vinho-700 hover:underline">Ver no mapa</a>
      </Cartao>

      {passadas.length > 0 && (
        <section>
          <h2 className="mb-3 px-1 text-sm font-semibold uppercase tracking-wider text-suave">Histórico</h2>
          <Cartao className="divide-y divide-linha">
            {passadas.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div><p className="font-medium">{TIPO_CONSULTA[c.tipo] ?? c.tipo}</p><p className="text-sm text-suave">{dataLonga(c.inicio)}</p></div>
                <Selo tom={STATUS[c.status]?.tom}>{STATUS[c.status]?.nome ?? c.status}</Selo>
              </div>
            ))}
          </Cartao>
        </section>
      )}
    </div>
  );
}
