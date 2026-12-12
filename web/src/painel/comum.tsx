import { useSessao } from "../sessao";
import { Selo } from "../ui";

export const REGRA: Record<string, string> = {
  pa_urgente: "Pressão muito alta",
  pa_fora: "Pressão acima do limite",
  ganho_peso: "Ganho de peso rápido",
  sem_registro: "Sem registros",
};
export const GRAVIDADE: Record<string, { nome: string; tom: "perigo" | "atencao" | "info" }> = {
  urgente: { nome: "Urgente", tom: "perigo" },
  atencao: { nome: "Atenção", tom: "atencao" },
  info: { nome: "Info", tom: "info" },
};
export const CLASSE_PA: Record<string, { nome: string; tom: "ok" | "atencao" | "perigo" | "neutro" }> = {
  otima: { nome: "Ótima", tom: "ok" }, normal: { nome: "Normal", tom: "ok" }, pre: { nome: "Pré-hipertensão", tom: "atencao" },
  has1: { nome: "Estágio 1", tom: "atencao" }, has2: { nome: "Estágio 2", tom: "perigo" }, has3: { nome: "Estágio 3", tom: "perigo" },
};

export function SeloGravidade({ g }: { g: string }) {
  const x = GRAVIDADE[g] ?? GRAVIDADE.info!;
  return <Selo tom={x.tom}>{x.nome}</Selo>;
}

export function useClinico() {
  const { usuario } = useSessao();
  return { clinico: usuario?.papel === "medica" || usuario?.papel === "equipe", medica: usuario?.papel === "medica", papel: usuario?.papel };
}

export function Cabecalho({ titulo, subtitulo, acoes }: { titulo: string; subtitulo?: React.ReactNode; acoes?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight lg:text-[32px]">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-suave">{subtitulo}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  );
}

export const iniciais = (nome: string) => nome.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("");

export function Avatar({ nome, tamanho = "md" }: { nome: string; tamanho?: "sm" | "md" | "lg" }) {
  const t = tamanho === "sm" ? "size-8 text-xs" : tamanho === "lg" ? "size-14 text-lg" : "size-10 text-sm";
  return <span className={`grid shrink-0 place-items-center rounded-full bg-vinho-100 font-semibold text-vinho-700 ${t}`}>{iniciais(nome)}</span>;
}

/** Link de convite completo para enviar por WhatsApp. */
export function linkConvite(caminho: string) {
  return `${location.origin}${caminho}`;
}
export function whatsConvite(nome: string, celular: string | null, caminho: string) {
  const txt = `Olá, ${nome.split(" ")[0]}! Aqui é da equipe da Dra. Claudinelli Aguilar. Seu acesso ao app CardioCuida está pronto. Crie sua senha neste link (vale por 14 dias): ${linkConvite(caminho)}`;
  const tel = (celular ?? "").replace(/\D/g, "");
  return `https://api.whatsapp.com/send?${tel ? `phone=${tel.length <= 11 ? `55${tel}` : tel}&` : ""}text=${encodeURIComponent(txt)}`;
}
