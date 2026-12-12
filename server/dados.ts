/** Consultas de dados de um paciente, usadas pela área do paciente e pelo painel da equipe. */
import type { Db } from "./db.ts";

export const FUSO = "America/Sao_Paulo";

/** Data de hoje no fuso de Goiânia/Brasília (AAAA-MM-DD). */
export function hojeBr(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export function somarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Segunda-feira da semana do dia. */
export function inicioSemana(dia: string): string {
  const d = new Date(`${dia}T12:00:00Z`);
  const dow = d.getUTCDay();
  return somarDias(dia, dow === 0 ? -6 : 1 - dow);
}
export const diaDaSemana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();

export async function serie(db: Db, pid: string, dias: number) {
  const pa = await db.q(`SELECT id, pas, pad, pulso, momento, sintoma, medido_em FROM registro_pa WHERE paciente_id = $1 AND medido_em > now() - make_interval(days => $2) ORDER BY medido_em`, [pid, dias]);
  const medidas = await db.q(`SELECT id, peso, cintura, medido_em FROM registro_medida WHERE paciente_id = $1 AND medido_em > now() - make_interval(days => $2) ORDER BY medido_em`, [pid, dias]);
  return { pa, medidas };
}

export async function paciente(db: Db, pid: string) {
  return db.um<Record<string, unknown> & { usuario_id: string | null; nome: string }>(
    `SELECT p.*, u.login, u.ultimo_acesso, (u.senha_hash IS NOT NULL) AS ativou, (u.convite_token IS NOT NULL AND u.convite_expira > now()) AS convite_pendente
       FROM paciente p LEFT JOIN usuario u ON u.id = p.usuario_id WHERE p.id = $1`,
    [pid],
  );
}

export async function atividadesSemana(db: Db, pid: string, semana: string) {
  const fim = somarDias(semana, 6);
  const atividades = await db.q<{ id: string; titulo: string; detalhe: string | null; tipo: string; minutos: number | null; dias: number[]; ativo: boolean; ordem: number }>(
    `SELECT id, titulo, detalhe, tipo, minutos, dias, ativo, ordem FROM atividade WHERE paciente_id = $1 AND ativo ORDER BY ordem, criado_em`,
    [pid],
  );
  const feitas = await db.q<{ atividade_id: string; dia: string; minutos: number | null }>(
    `SELECT f.atividade_id, f.dia, f.minutos FROM atividade_feita f JOIN atividade a ON a.id = f.atividade_id WHERE a.paciente_id = $1 AND f.dia BETWEEN $2 AND $3`,
    [pid, semana, fim],
  );
  return { semana, atividades, feitas };
}

/** Minutos de aeróbico por semana nas últimas N semanas (para o gráfico de constância). */
export async function aerobicoSemanas(db: Db, pid: string, semanas: number) {
  const hoje = hojeBr();
  const ini = somarDias(inicioSemana(hoje), -7 * (semanas - 1));
  const r = await db.q<{ semana: string; minutos: number }>(
    `SELECT to_char(date_trunc('week', f.dia::timestamp), 'YYYY-MM-DD') AS semana, sum(coalesce(f.minutos, a.minutos, 0))::int AS minutos
       FROM atividade_feita f JOIN atividade a ON a.id = f.atividade_id
      WHERE a.paciente_id = $1 AND a.tipo = 'aerobico' AND f.dia >= $2 GROUP BY 1 ORDER BY 1`,
    [pid, ini],
  );
  const mapa = new Map(r.map((x) => [x.semana, x.minutos]));
  return Array.from({ length: semanas }, (_, i) => {
    const s = somarDias(ini, 7 * i);
    return { semana: s, minutos: mapa.get(s) ?? 0 };
  });
}

export async function exames(db: Db, pid: string) {
  const ex = await db.q<Record<string, unknown> & { id: string }>(
    `SELECT e.id, e.categoria, e.titulo, e.data, e.enviado_por, e.visto_em, e.comentario, e.comentado_em, e.criado_em, e.arquivo_id, a.mime, a.nome AS arquivo_nome
       FROM exame e LEFT JOIN arquivo a ON a.id = e.arquivo_id WHERE e.paciente_id = $1 ORDER BY e.data DESC, e.criado_em DESC`,
    [pid],
  );
  const res = await db.q<{ exame_id: string }>(
    `SELECT r.exame_id, r.id, r.analito, r.valor, r.unidade, r.ref_min, r.ref_max, r.ordem FROM exame_resultado r JOIN exame e ON e.id = r.exame_id WHERE e.paciente_id = $1 ORDER BY r.ordem`,
    [pid],
  );
  return ex.map((e) => ({ ...e, resultados: res.filter((r) => r.exame_id === e.id) }));
}

export async function documentos(db: Db, pid: string) {
  return db.q(
    `SELECT d.id, d.tipo, d.titulo, d.data, d.validade, d.itens, d.recado, d.assinatura_icp, d.assinatura_detalhe, d.lido_em, d.criado_em, d.arquivo_id, a.nome AS arquivo_nome, a.sha256
       FROM documento d LEFT JOIN arquivo a ON a.id = d.arquivo_id WHERE d.paciente_id = $1 ORDER BY d.data DESC, d.criado_em DESC`,
    [pid],
  );
}

export async function consultas(db: Db, pid: string) {
  return db.q(`SELECT id, inicio, duracao_min, tipo, status, observacao FROM consulta WHERE paciente_id = $1 ORDER BY inicio`, [pid]);
}

/** Linha do tempo: consultas, documentos, exames e marcos (primeiro registro, menor peso). */
export async function linhaDoTempo(db: Db, pid: string) {
  const r = await db.q<{ tipo: string; titulo: string; detalhe: string | null; em: Date | string }>(
    `SELECT 'consulta' AS tipo, CASE tipo WHEN 'primeira' THEN 'Primeira consulta' WHEN 'retorno' THEN 'Consulta de retorno' WHEN 'avaliacao' THEN 'Avaliação' ELSE 'Consulta online' END AS titulo, status AS detalhe, inicio AS em
       FROM consulta WHERE paciente_id = $1 AND status IN ('realizada','agendada','confirmada')
     UNION ALL SELECT 'documento', titulo, tipo, data::timestamptz FROM documento WHERE paciente_id = $1
     UNION ALL SELECT 'exame', titulo, categoria, data::timestamptz FROM exame WHERE paciente_id = $1
     ORDER BY em DESC`,
    [pid],
  );
  return r;
}
