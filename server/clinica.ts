/** Configuração do consultório (uma clínica só) e regras de alerta. Regras fixas, sem IA. */
import type { Db } from "./db.ts";
import { uuid } from "./seguranca.ts";

export interface Limiares {
  pa_pas: number;
  pa_pad: number;
  urg_pas: number;
  urg_pad: number;
  ganho_kg: number;
  ganho_dias: number;
  sem_registro_dias: number;
}

export interface ConfigClinica {
  nome_app: string;
  medica: string;
  especialidade: string;
  crm: string;
  rqe: string;
  cidade: string;
  endereco: string;
  telefone: string;
  whatsapp: string;
  instagram: string;
  site: string;
  horarios: string;
  mapa_url: string;
  limiares: Limiares;
}

export const PADRAO: ConfigClinica = {
  nome_app: "CardioCuida",
  medica: "Dra. Claudinelli Aguilar",
  especialidade: "Cardiologia | Nutrologia",
  crm: "CRM 6781",
  rqe: "RQE 2511",
  cidade: "Goiânia - GO",
  endereco: "Av. Dep. Jamel Cecílio, 2929 - Jardim Goiás, Goiânia - GO, 74810-100",
  telefone: "",
  whatsapp: "556291334128",
  instagram: "draclaudinelliaguilar",
  site: "https://claudinelliaguilar.com.br",
  horarios: "Segunda a sexta, com hora marcada",
  mapa_url: "https://www.google.com/maps/search/?api=1&query=Av.+Dep.+Jamel+Cec%C3%ADlio%2C+2929+-+Jardim+Goi%C3%A1s%2C+Goi%C3%A2nia+-+GO%2C+74810-100",
  limiares: { pa_pas: 140, pa_pad: 90, urg_pas: 180, urg_pad: 110, ganho_kg: 2, ganho_dias: 10, sem_registro_dias: 14 },
};

export async function lerConfig(db: Db): Promise<ConfigClinica> {
  const r = await db.um<{ config: Partial<ConfigClinica> }>(`SELECT config FROM clinica WHERE id = 1`);
  const c = r?.config ?? {};
  return { ...PADRAO, ...c, limiares: { ...PADRAO.limiares, ...(c.limiares ?? {}) } };
}

export async function gravarConfig(db: Db, c: ConfigClinica): Promise<void> {
  await db.q(`UPDATE clinica SET config = $1::jsonb, atualizado_em = now() WHERE id = 1`, [JSON.stringify(c)]);
}

const fmtData = (d: Date) => d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

async function abrir(db: Db, pacienteId: string, regra: string, gravidade: string, detalhe: string, quando?: Date) {
  await db.q(
    `INSERT INTO alerta (id, paciente_id, regra, gravidade, detalhe, criado_em) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (paciente_id, regra) WHERE resolvido_em IS NULL DO UPDATE SET detalhe = EXCLUDED.detalhe`,
    [uuid(), pacienteId, regra, gravidade, detalhe, quando ?? new Date()],
  );
}

/** Reavalia as regras de um paciente. "agora" permite gerar o histórico da demonstração. */
export async function avaliarAlertas(db: Db, pacienteId: string, lim: Limiares, agora = new Date()): Promise<void> {
  const ate = agora.toISOString();
  const pas = await db.q<{ pas: number; pad: number; momento: string; medido_em: Date }>(
    `SELECT pas, pad, momento, medido_em FROM registro_pa WHERE paciente_id = $1 AND medido_em <= $2 AND medido_em > $2::timestamptz - interval '7 days' ORDER BY medido_em DESC`,
    [pacienteId, ate],
  );
  const urg = pas.find((p) => p.medido_em.getTime() > agora.getTime() - 48 * 3600e3 && (p.pas >= lim.urg_pas || p.pad >= lim.urg_pad));
  if (urg) await abrir(db, pacienteId, "pa_urgente", "urgente", `PA ${urg.pas}/${urg.pad} em ${fmtData(urg.medido_em)}${urg.momento === "sintoma" ? " com sintoma" : ""}`, urg.medido_em);
  const [a, b] = pas;
  if (!urg && a && b && (a.pas >= lim.pa_pas || a.pad >= lim.pa_pad) && (b.pas >= lim.pa_pas || b.pad >= lim.pa_pad)) {
    await abrir(db, pacienteId, "pa_fora", "atencao", `PA ${b.pas}/${b.pad} e ${a.pas}/${a.pad} em duas medidas seguidas, ${fmtData(a.medido_em)}`, a.medido_em);
  }
  const pesos = await db.q<{ peso: number; medido_em: Date }>(
    `SELECT peso, medido_em FROM registro_medida WHERE paciente_id = $1 AND peso IS NOT NULL AND medido_em <= $2 AND medido_em > $2::timestamptz - make_interval(days => $3) ORDER BY medido_em`,
    [pacienteId, ate, lim.ganho_dias],
  );
  if (pesos.length >= 2) {
    const ultimo = pesos[pesos.length - 1]!;
    const menor = Math.min(...pesos.map((p) => p.peso));
    const ganho = Math.round((ultimo.peso - menor) * 10) / 10;
    if (ganho >= lim.ganho_kg) await abrir(db, pacienteId, "ganho_peso", "atencao", `Ganho de ${ganho.toLocaleString("pt-BR")} kg em ${lim.ganho_dias} dias`, ultimo.medido_em);
  }
}

/** Pacientes sem registro há N dias (roda periodicamente). */
export async function avaliarAusencias(db: Db, lim: Limiares, agora = new Date()): Promise<void> {
  const r = await db.q<{ id: string; ultimo: Date | null; criado_em: Date }>(
    `SELECT p.id, p.criado_em, GREATEST((SELECT max(medido_em) FROM registro_pa WHERE paciente_id = p.id), (SELECT max(medido_em) FROM registro_medida WHERE paciente_id = p.id)) AS ultimo
       FROM paciente p WHERE p.ativo AND p.usuario_id IS NOT NULL`,
  );
  const limite = agora.getTime() - lim.sem_registro_dias * 86400e3;
  for (const p of r) {
    const ref = p.ultimo ?? p.criado_em;
    if (ref.getTime() < limite) {
      const txt = p.ultimo ? `Sem registros desde ${p.ultimo.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "Ainda não fez nenhum registro";
      await abrir(db, p.id, "sem_registro", "info", txt);
    } else {
      await db.q(`UPDATE alerta SET resolvido_em = now() WHERE paciente_id = $1 AND regra = 'sem_registro' AND resolvido_em IS NULL`, [p.id]);
    }
  }
}
