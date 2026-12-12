/**
 * Dados FICTÍCIOS de demonstração. Nenhum paciente real. Gera ~6 meses de histórico coerente (pressão caindo com o
 * tratamento, peso descendo devagar, adesão variável) e os casos que mostram os alertas do painel.
 */
import type { Armazem } from "./arquivos.ts";
import { guardarArquivo } from "./arquivos.ts";
import { avaliarAlertas, avaliarAusencias, gravarConfig, PADRAO } from "./clinica.ts";
import type { Db } from "./db.ts";
import { hojeBr, somarDias } from "./dados.ts";
import { gerarPdf } from "./pdf.ts";
import { hashSenha, loginCanonico, sha256, uuid } from "./seguranca.ts";

export const LOGINS_DEMO = {
  medica: { login: "medica@demo.cardiocuida", senha: "Cardio2026" },
  secretaria: { login: "secretaria@demo.cardiocuida", senha: "Cardio2026" },
  paciente: { login: "maria@demo.cardiocuida", senha: "Paciente2026" },
};

// Gerador determinístico (a demo sai igual toda vez).
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Perfil {
  nome: string;
  email: string;
  sexo: "F" | "M";
  idade: number;
  altura: number;
  plano: "semestral" | "anual";
  mesesPlano: number;
  objetivos: string[];
  pas0: number; pad0: number; pasAlvo: number; padAlvo: number;
  peso0: number; perdaKg: number; cint0: number;
  adesao: number; // 0..1
  registra: number; // prob. de medir de manhã
  ultimoRegistroDiasAtras?: number;
  casoEspecial?: "pa_alta" | "ganho" | "urgente";
  semAcesso?: boolean;
  metaLdl?: number;
}

const PERFIS: Perfil[] = [
  { nome: "Maria Helena Souza", email: "maria@demo.cardiocuida", sexo: "F", idade: 54, altura: 162, plano: "anual", mesesPlano: 5, objetivos: ["Emagrecimento 40+", "Redução de risco CV"], pas0: 142, pad0: 90, pasAlvo: 127, padAlvo: 81, peso0: 88.6, perdaKg: 6.2, cint0: 103, adesao: 0.82, registra: 0.92, metaLdl: 70 },
  { nome: "Roberto Lima", email: "roberto@demo.cardiocuida", sexo: "M", idade: 61, altura: 174, plano: "semestral", mesesPlano: 3, objetivos: ["Redução de risco CV"], pas0: 158, pad0: 96, pasAlvo: 150, padAlvo: 93, peso0: 91.4, perdaKg: 0.4, cint0: 104, adesao: 0.4, registra: 0.7, casoEspecial: "pa_alta", metaLdl: 70 },
  { nome: "Sandra Melo", email: "sandra@demo.cardiocuida", sexo: "F", idade: 47, altura: 158, plano: "semestral", mesesPlano: 2, objetivos: ["Emagrecimento 40+"], pas0: 126, pad0: 80, pasAlvo: 121, padAlvo: 78, peso0: 95.1, perdaKg: -1.7, cint0: 107, adesao: 0.25, registra: 0.6, casoEspecial: "ganho" },
  { nome: "Carlos Teixeira", email: "carlos@demo.cardiocuida", sexo: "M", idade: 58, altura: 170, plano: "semestral", mesesPlano: 2, objetivos: ["Redução de risco CV"], pas0: 148, pad0: 92, pasAlvo: 140, padAlvo: 88, peso0: 86.0, perdaKg: 1.0, cint0: 99, adesao: 0.3, registra: 0.5, ultimoRegistroDiasAtras: 18 },
  { nome: "Patrícia Andrade", email: "patricia@demo.cardiocuida", sexo: "F", idade: 52, altura: 165, plano: "anual", mesesPlano: 8, objetivos: ["Emagrecimento 40+", "Climatério e menopausa"], pas0: 136, pad0: 86, pasAlvo: 118, padAlvo: 76, peso0: 84.2, perdaKg: 9.1, cint0: 98, adesao: 0.9, registra: 0.95 },
  { nome: "Luciana Prado", email: "luciana@demo.cardiocuida", sexo: "F", idade: 49, altura: 160, plano: "anual", mesesPlano: 6, objetivos: ["Climatério e menopausa", "Emagrecimento 40+"], pas0: 130, pad0: 84, pasAlvo: 119, padAlvo: 77, peso0: 79.5, perdaKg: 5.4, cint0: 94, adesao: 0.75, registra: 0.85 },
  { nome: "Antônio Ferreira", email: "antonio@demo.cardiocuida", sexo: "M", idade: 66, altura: 172, plano: "anual", mesesPlano: 9, objetivos: ["Redução de risco CV", "Controle da pressão"], pas0: 164, pad0: 98, pasAlvo: 132, padAlvo: 82, peso0: 96.8, perdaKg: 7.6, cint0: 110, adesao: 0.7, registra: 0.9, metaLdl: 55 },
  { nome: "Juliana Martins", email: "juliana@demo.cardiocuida", sexo: "F", idade: 44, altura: 168, plano: "semestral", mesesPlano: 4, objetivos: ["Emagrecimento 40+"], pas0: 124, pad0: 82, pasAlvo: 116, padAlvo: 75, peso0: 82.3, perdaKg: 4.8, cint0: 92, adesao: 0.65, registra: 0.75 },
  { nome: "Paulo Henrique Rocha", email: "paulo@demo.cardiocuida", sexo: "M", idade: 63, altura: 176, plano: "anual", mesesPlano: 1, objetivos: ["Controle da pressão", "Redução de risco CV"], pas0: 168, pad0: 102, pasAlvo: 160, padAlvo: 98, peso0: 101.2, perdaKg: 0.9, cint0: 112, adesao: 0.5, registra: 0.8, casoEspecial: "urgente", metaLdl: 70 },
  { nome: "Regina Couto", email: "regina@demo.cardiocuida", sexo: "F", idade: 57, altura: 155, plano: "anual", mesesPlano: 11, objetivos: ["Climatério e menopausa", "Redução de risco CV"], pas0: 144, pad0: 90, pasAlvo: 122, padAlvo: 78, peso0: 76.9, perdaKg: 8.3, cint0: 95, adesao: 0.88, registra: 0.9 },
  { nome: "Fernanda Lopes", email: "fernanda@demo.cardiocuida", sexo: "F", idade: 51, altura: 163, plano: "semestral", mesesPlano: 5, objetivos: ["Emagrecimento 40+"], pas0: 128, pad0: 83, pasAlvo: 120, padAlvo: 78, peso0: 90.4, perdaKg: 5.9, cint0: 101, adesao: 0.6, registra: 0.7 },
  { nome: "Marcos Vieira", email: "marcos@demo.cardiocuida", sexo: "M", idade: 55, altura: 180, plano: "semestral", mesesPlano: 3, objetivos: ["Redução de risco CV"], pas0: 146, pad0: 94, pasAlvo: 133, padAlvo: 85, peso0: 98.0, perdaKg: 3.2, cint0: 106, adesao: 0.55, registra: 0.65 },
  { nome: "Cláudia Ribeiro", email: "claudia@demo.cardiocuida", sexo: "F", idade: 60, altura: 159, plano: "anual", mesesPlano: 7, objetivos: ["Controle da pressão", "Emagrecimento 40+"], pas0: 152, pad0: 92, pasAlvo: 128, padAlvo: 80, peso0: 83.7, perdaKg: 6.6, cint0: 100, adesao: 0.78, registra: 0.88 },
  { nome: "Helena Duarte", email: "helena@demo.cardiocuida", sexo: "F", idade: 48, altura: 166, plano: "semestral", mesesPlano: 0, objetivos: ["Emagrecimento 40+"], pas0: 132, pad0: 85, pasAlvo: 132, padAlvo: 85, peso0: 87.0, perdaKg: 0, cint0: 99, adesao: 0, registra: 0, semAcesso: true },
];

const DIA_MS = 86400e3;
/** Horário em Goiânia (UTC-3) para o dia e hora pedidos. */
const emBr = (dia: string, h: number, m: number) => new Date(`${dia}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00-03:00`);

async function inserirLote(db: Db, tabela: string, cols: string[], linhas: unknown[][]) {
  for (let i = 0; i < linhas.length; i += 300) {
    const parte = linhas.slice(i, i + 300);
    const vals: unknown[] = [];
    const ph = parte.map((l) => `(${l.map((v) => { vals.push(v); return `$${vals.length}`; }).join(",")})`).join(",");
    await db.q(`INSERT INTO ${tabela} (${cols.join(",")}) VALUES ${ph}`, vals);
  }
}

export async function semearDemo(db: Db, armazem: Armazem): Promise<void> {
  const ja = await db.um<{ n: number }>(`SELECT count(*)::int AS n FROM usuario`);
  if (ja && ja.n > 0) return;
  console.log("[demo] gerando dados fictícios…");
  await gravarConfig(db, PADRAO);
  const senhaEquipe = await hashSenha(LOGINS_DEMO.medica.senha);
  const medicaId = uuid();
  await db.q(`INSERT INTO usuario (id, nome, login, papel, senha_hash) VALUES ($1,'Dra. Claudinelli Aguilar',$2,'medica',$3)`, [medicaId, LOGINS_DEMO.medica.login, senhaEquipe]);
  await db.q(`INSERT INTO usuario (id, nome, login, papel, senha_hash) VALUES ($1,'Ana Paula (secretária)',$2,'secretaria',$3)`, [uuid(), LOGINS_DEMO.secretaria.login, senhaEquipe]);
  const senhaPac = await hashSenha(LOGINS_DEMO.paciente.senha);
  const hoje = hojeBr();
  const agora = Date.now();

  for (const [idx, pf] of PERFIS.entries()) {
    const r = rng(1000 + idx * 7919);
    const uid = uuid();
    const pid = uuid();
    const diasPlano = Math.max(1, Math.round(pf.mesesPlano * 30.4));
    const inicio = somarDias(hoje, -diasPlano);
    const nasc = somarDias(hoje, -Math.round(pf.idade * 365.25 + r() * 300));
    await db.q(`INSERT INTO usuario (id, nome, login, papel, senha_hash, convite_token, convite_expira, ultimo_acesso) VALUES ($1,$2,$3,'paciente',$4,$5,$6,$7)`, [
      uid, pf.nome, loginCanonico(pf.email), pf.semAcesso ? null : senhaPac, pf.semAcesso ? sha256(`demo-convite-${idx}`) : null, pf.semAcesso ? new Date(agora + 10 * DIA_MS) : null,
      pf.semAcesso ? null : new Date(agora - r() * 3 * DIA_MS),
    ]);
    const celular = `55629${String(81000000 + Math.floor(r() * 18999999)).slice(0, 8)}`;
    await db.q(
      `INSERT INTO paciente (id, usuario_id, nome, nascimento, sexo, celular, email, altura_cm, plano, plano_inicio, objetivos, meta_pas, meta_pad, meta_peso, meta_cintura, meta_ldl, meta_aerobico_min, criado_em)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,150,$17)`,
      [pid, uid, pf.nome, nasc, pf.sexo, celular, pf.email, pf.altura, pf.plano, inicio, pf.objetivos, pf.idade >= 60 ? 135 : 130, pf.idade >= 60 ? 85 : 80,
        Math.round((pf.peso0 - Math.max(pf.perdaKg, 4) - 4) * 10) / 10, pf.sexo === "F" ? 88 : 98, pf.metaLdl ?? 100, new Date(agora - (diasPlano + 3) * DIA_MS)],
    );
    if (!pf.semAcesso) {
      for (const doc of ["termos", "privacidade", "notificacoes"]) await db.q(`INSERT INTO consentimento (id, usuario_id, documento, versao, aceito_em) VALUES ($1,$2,$3,'2026-12-12',$4)`, [uuid(), uid, doc, new Date(agora - diasPlano * DIA_MS)]);
    }

    // ---- registros de pressão e medidas ----
    const pas: unknown[][] = [];
    const med: unknown[][] = [];
    const ultimoDia = pf.ultimoRegistroDiasAtras ?? 0;
    for (let d = diasPlano; d >= ultimoDia; d--) {
      if (pf.registra === 0) break;
      const dia = somarDias(hoje, -d);
      const t = 1 - d / diasPlano; // 0 no início, 1 hoje
      const ease = 1 - Math.pow(1 - t, 2);
      const basePas = pf.pas0 + (pf.pasAlvo - pf.pas0) * ease;
      const basePad = pf.pad0 + (pf.padAlvo - pf.pad0) * ease;
      if (r() < pf.registra) {
        const h = 6 + Math.floor(r() * 3), m = Math.floor(r() * 60);
        const q = emBr(dia, h, m);
        if (q.getTime() < agora) pas.push([uuid(), pid, Math.round(basePas + (r() - 0.5) * 12), Math.round(basePad + (r() - 0.5) * 8), 62 + Math.floor(r() * 22), "manha", null, q]);
      }
      if (r() < pf.registra * 0.55) {
        const q = emBr(dia, 20 + Math.floor(r() * 2), Math.floor(r() * 60));
        if (q.getTime() < agora) pas.push([uuid(), pid, Math.round(basePas + 4 + (r() - 0.5) * 12), Math.round(basePad + 2 + (r() - 0.5) * 8), 66 + Math.floor(r() * 20), "noite", null, q]);
      }
      const dow = new Date(`${dia}T12:00:00Z`).getUTCDay();
      if (dow === 1 || dow === 4 || (r() < 0.1)) {
        const peso = pf.peso0 - pf.perdaKg * ease + (r() - 0.5) * 0.8;
        const cint = dow === 1 ? pf.cint0 - pf.perdaKg * 0.9 * ease + (r() - 0.5) * 1.2 : null;
        const q = emBr(dia, 7, 10 + Math.floor(r() * 40));
        if (q.getTime() < agora) med.push([uuid(), pid, Math.round(peso * 10) / 10, cint ? Math.round(cint) : null, q]);
      }
    }
    // Casos especiais que acendem os alertas do painel.
    if (pf.casoEspecial === "pa_alta") {
      const ontem = somarDias(hoje, -1);
      pas.push([uuid(), pid, 162, 98, 84, "manha", null, emBr(ontem, 8, 2)], [uuid(), pid, 158, 96, 82, "manha", null, emBr(ontem, 8, 5)]);
    }
    if (pf.casoEspecial === "ganho") {
      // Tira as pesagens normais dos últimos 12 dias e põe uma subida de ~2,7 kg em 9 dias.
      const corte = emBr(somarDias(hoje, -12), 0, 0).getTime();
      for (let i = med.length - 1; i >= 0; i--) if (med[i]![1] === pid && (med[i]![4] as Date).getTime() > corte) med.splice(i, 1);
      const base = (med.filter((x) => x[1] === pid && x[2] != null).at(-1)?.[2] as number | undefined) ?? pf.peso0;
      for (let k = 9; k >= 0; k -= 3) med.push([uuid(), pid, Math.round((base + 0.3 + (9 - k) * 0.3) * 10) / 10, k === 0 ? Math.round(pf.cint0 + 1) : null, k === 0 ? new Date(Math.min(emBr(hoje, 7, 30).getTime(), agora - 2 * 3600e3)) : emBr(somarDias(hoje, -k), 7, 30)]);
    }
    if (pf.casoEspecial === "urgente") {
      pas.push([uuid(), pid, 184, 112, 96, "sintoma", "Dor de cabeça forte e visão embaçada", new Date(agora - 5 * 3600e3)]);
    }
    if (pas.length) await inserirLote(db, "registro_pa", ["id", "paciente_id", "pas", "pad", "pulso", "momento", "sintoma", "medido_em"], pas);
    if (med.length) await inserirLote(db, "registro_medida", ["id", "paciente_id", "peso", "cintura", "medido_em"], med);

    // ---- atividades combinadas ----
    const atividades = [
      { titulo: "Caminhada 30 min", detalhe: "Intensidade moderada: consegue falar, não cantar", tipo: "aerobico", minutos: 30, dias: [1, 2, 3, 4, 5] },
      { titulo: "Treino de força", detalhe: "3 séries de 12: agachamento, ponte, panturrilha", tipo: "forca", minutos: 25, dias: [2, 4] },
      { titulo: "Beber 2 litros de água", detalhe: "Ao longo do dia", tipo: "habito", minutos: null, dias: [0, 1, 2, 3, 4, 5, 6] },
      { titulo: "Dormir antes das 23h", detalhe: "Meta de 7 horas de sono", tipo: "habito", minutos: null, dias: [0, 1, 2, 3, 4, 5, 6] },
    ];
    if (pf.objetivos.includes("Controle da pressão")) atividades.push({ titulo: "Sal: até 1 colher de chá por dia", detalhe: "Evitar embutidos e temperos prontos", tipo: "habito", minutos: null, dias: [0, 1, 2, 3, 4, 5, 6] });
    const feitas: unknown[][] = [];
    for (const [i, a] of atividades.entries()) {
      const aid = uuid();
      await db.q(`INSERT INTO atividade (id, paciente_id, titulo, detalhe, tipo, minutos, dias, ordem) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [aid, pid, a.titulo, a.detalhe, a.tipo, a.minutos, a.dias, i]);
      for (let d = Math.min(diasPlano, 120); d >= ultimoDia; d--) {
        const dia = somarDias(hoje, -d);
        const dow = new Date(`${dia}T12:00:00Z`).getUTCDay();
        if (!a.dias.includes(dow)) continue;
        if (d === 0 && i % 2 === 1) continue; // hoje: só parte feita, como no protótipo
        if (r() < pf.adesao) feitas.push([aid, dia, a.tipo === "aerobico" ? (r() < 0.25 ? 40 : 30) : null]);
      }
    }
    if (feitas.length) await inserirLote(db, "atividade_feita", ["atividade_id", "dia", "minutos"], feitas);

    // ---- consultas: mensais desde o início + a próxima ----
    const cons: unknown[][] = [];
    if (!pf.semAcesso) {
      cons.push([uuid(), pid, emBr(inicio, 9 + (idx % 8), 0), 60, "primeira", "realizada"]);
      for (let m = 1; m <= Math.floor(pf.mesesPlano); m++) {
        const d = somarDias(inicio, m * 30);
        if (d >= hoje) break;
        cons.push([uuid(), pid, emBr(d, 9 + ((idx + m) % 8), 0), 50, "retorno", r() < 0.08 ? "faltou" : "realizada"]);
      }
      const proxDias = 2 + ((idx * 3) % 26);
      let prox = somarDias(hoje, proxDias);
      const dowp = new Date(`${prox}T12:00:00Z`).getUTCDay();
      if (dowp === 0) prox = somarDias(prox, 1);
      if (dowp === 6) prox = somarDias(prox, 2);
      cons.push([uuid(), pid, emBr(prox, 8 + (idx % 9), idx % 2 ? 30 : 0), 50, "retorno", idx % 3 === 0 ? "confirmada" : "agendada"]);
    } else {
      cons.push([uuid(), pid, emBr(somarDias(hoje, 3), 15, 0), 60, "primeira", "agendada"]);
    }
    await inserirLote(db, "consulta", ["id", "paciente_id", "inicio", "duracao_min", "tipo", "status"], cons);

    if (pf.semAcesso) continue;

    // ---- exames ----
    const ldl0 = 150 + r() * 40, ldlMeta = pf.metaLdl ?? 100;
    const labs = [
      { dias: Math.min(diasPlano, 150), fator: 0 },
      { dias: Math.max(Math.round(diasPlano / 2), 20), fator: 0.55 },
      { dias: idx === 0 ? 14 : Math.max(Math.round(diasPlano / 5), 8), fator: 0.85 },
    ].filter((x, i, arr) => i === 0 || x.dias < arr[i - 1]!.dias);
    for (const [k, lab] of labs.entries()) {
      const eid = uuid();
      const data = somarDias(hoje, -lab.dias);
      const recente = k === labs.length - 1;
      const pendente = recente && (idx === 2 || idx === 7);
      const enviadoPor = recente ? "paciente" : "equipe";
      const pdf = gerarPdf([
        { texto: "LABORATÓRIO DEMONSTRAÇÃO - RESULTADO DE EXAMES", tam: 13, negrito: true, espaco: 40 },
        { texto: `Paciente: ${pf.nome}`, espaco: 26 },
        { texto: `Data da coleta: ${data.split("-").reverse().join("/")}` },
        { texto: "Documento fictício gerado para demonstração do CardioCuida.", cor: [0.5, 0.4, 0.45] },
      ]);
      const arq = await guardarArquivo(db, armazem, `exames-${data}.pdf`, pdf);
      const comentario = pendente ? null : recente && idx === 0
        ? `LDL melhorou, mas ainda acima da sua meta de ${ldlMeta}. Mantemos a dose e conversamos no retorno.`
        : recente ? "Resultados dentro do esperado para esta fase do acompanhamento. Seguimos o plano." : null;
      await db.q(`INSERT INTO exame (id, paciente_id, categoria, titulo, data, arquivo_id, enviado_por, visto_em, comentario, comentado_em, criado_em) VALUES ($1,$2,'laboratorio','Exames laboratoriais',$3,$4,$5,$6,$7,$8,$9)`, [
        eid, pid, data, arq.id, enviadoPor, pendente ? null : emBr(somarDias(data, 1), 18, 0), comentario, comentario ? emBr(somarDias(data, 1), 18, 0) : null, emBr(data, 15, 0),
      ]);
      if (pendente) continue;
      const f = lab.fator;
      const ldl = idx === 0 && recente ? 98 : Math.round(ldl0 - (ldl0 - ldlMeta * 1.15) * f);
      const res: [string, number, string, number | null, number | null][] = [
        ["LDL-colesterol", ldl, "mg/dL", null, ldlMeta],
        ["HDL-colesterol", Math.round(42 + f * 8 + r() * 6), "mg/dL", 40, null],
        ["Triglicerídeos", Math.round(210 - f * 70 + r() * 20), "mg/dL", null, 150],
        ["Hemoglobina glicada", Math.round((6.4 - f * 0.6 + r() * 0.2) * 10) / 10, "%", null, 5.7],
        ["Glicemia de jejum", Math.round(108 - f * 14 + r() * 6), "mg/dL", 70, 99],
        ["Creatinina", Math.round((0.7 + r() * 0.3) * 10) / 10, "mg/dL", 0.5, 1.2],
      ];
      for (const [o, x] of res.entries()) await db.q(`INSERT INTO exame_resultado (id, exame_id, analito, valor, unidade, ref_min, ref_max, ordem) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [uuid(), eid, x[0], x[1], x[2], x[3], x[4], o]);
    }
    if (idx % 2 === 0) {
      const data = somarDias(hoje, -Math.min(diasPlano - 5, 95));
      const pdf = gerarPdf([
        { texto: "ECOCARDIOGRAMA TRANSTORÁCICO - LAUDO", tam: 13, negrito: true, espaco: 40 },
        { texto: `Paciente: ${pf.nome}`, espaco: 26 },
        { texto: "Ventrículo esquerdo com dimensões e função sistólica preservadas." },
        { texto: "Fração de ejeção (Teichholz): 64%." },
        { texto: "Documento fictício gerado para demonstração do CardioCuida.", cor: [0.5, 0.4, 0.45], espaco: 30 },
      ]);
      const arq = await guardarArquivo(db, armazem, "ecocardiograma.pdf", pdf);
      await db.q(`INSERT INTO exame (id, paciente_id, categoria, titulo, data, arquivo_id, enviado_por, visto_em, criado_em) VALUES ($1,$2,'imagem','Ecocardiograma',$3,$4,'equipe',$5,$5)`, [uuid(), pid, data, arq.id, emBr(data, 17, 0)]);
    }

    // ---- documentos (receita assinada, plano alimentar, pedido de exames) ----
    const dataRec = idx === 0 ? somarDias(hoje, -10) : somarDias(hoje, -Math.min(diasPlano - 1, 20 + idx));
    const itens = pf.objetivos.includes("Redução de risco CV") || pf.objetivos.includes("Controle da pressão")
      ? [{ nome: "Losartana 50 mg", uso: "1 comprimido pela manhã" }, { nome: "Rosuvastatina 10 mg", uso: "1 comprimido à noite" }]
      : [{ nome: "Rosuvastatina 5 mg", uso: "1 comprimido à noite" }];
    if (pf.objetivos.includes("Emagrecimento 40+")) itens.push({ nome: "Semaglutida 1 mg", uso: "Aplicação subcutânea 1x por semana, aos sábados" });
    const recPdf = gerarPdf([
      { texto: "RECEITUÁRIO", tam: 15, negrito: true, espaco: 40 },
      { texto: "Dra. Claudinelli Aguilar - Cardiologia | CRM 6781 | RQE 2511", tam: 10, cor: [0.47, 0.04, 0.2] },
      { texto: `Paciente: ${pf.nome}`, espaco: 30 },
      { texto: "Uso contínuo", negrito: true, espaco: 24 },
      ...itens.flatMap((it, i) => [{ texto: `${i + 1}. ${it.nome}`, negrito: true, espaco: 22 }, { texto: `   ${it.uso}` }]),
      { texto: `Goiânia, ${dataRec.split("-").reverse().join("/")}`, espaco: 40 },
      { texto: "Documento fictício de DEMONSTRAÇÃO. Não é uma receita válida.", cor: [0.6, 0.1, 0.1], espaco: 30 },
    ], { assinaturaFalsaIcp: true });
    const arqRec = await guardarArquivo(db, armazem, `Receita_${pf.nome.split(" ")[0]}_${dataRec}.pdf`, recPdf);
    await db.q(
      `INSERT INTO documento (id, paciente_id, tipo, titulo, data, validade, itens, recado, arquivo_id, assinatura_icp, assinatura_detalhe, lido_em, criado_por, criado_em) VALUES ($1,$2,'receita',$3,$4,$5,$6::jsonb,$7,$8,true,'Assinatura digital ICP-Brasil encontrada (adbe.pkcs7.detached).',$9,$10,$11)`,
      [uuid(), pid, `Receita de ${dataRec.split("-").reverse().join("/")}`, dataRec, somarDias(dataRec, 180), JSON.stringify(itens), idx === 0 ? "Comece a nova dose no sábado. Qualquer dúvida, me escreva por aqui." : null, arqRec.id, idx === 0 ? null : emBr(dataRec, 20, 0), medicaId, emBr(dataRec, 18, 30)],
    );
    for (const [tipo, titulo, linhas] of [
      ["plano_alimentar", "Plano alimentar e suplementação", ["Café da manhã: proteína + fruta + fonte de fibra.", "Almoço e jantar: metade do prato com vegetais.", "Lanches: oleaginosas ou iogurte natural.", "Evitar ultraprocessados e bebidas açucaradas."]],
      ["pedido_exames", "Pedido de exames laboratoriais", ["Perfil lipídico completo", "Hemoglobina glicada", "Glicemia de jejum", "Creatinina e TFG", "TSH"]],
    ] as const) {
      const d = somarDias(hoje, -Math.min(diasPlano, 58 + idx));
      const pdf = gerarPdf([
        { texto: titulo.toUpperCase(), tam: 14, negrito: true, espaco: 40 },
        { texto: "Dra. Claudinelli Aguilar - CRM 6781 | RQE 2511", tam: 10, cor: [0.47, 0.04, 0.2] },
        { texto: `Paciente: ${pf.nome}`, espaco: 30 },
        ...linhas.map((t) => ({ texto: `- ${t}`, espaco: 20 })),
        { texto: "Documento fictício de DEMONSTRAÇÃO.", cor: [0.6, 0.1, 0.1], espaco: 36 },
      ], { assinaturaFalsaIcp: true });
      const arq = await guardarArquivo(db, armazem, `${tipo}.pdf`, pdf);
      await db.q(`INSERT INTO documento (id, paciente_id, tipo, titulo, data, arquivo_id, assinatura_icp, assinatura_detalhe, lido_em, criado_por, criado_em) VALUES ($1,$2,$3,$4,$5,$6,true,'Assinatura digital ICP-Brasil encontrada (adbe.pkcs7.detached).',$7,$8,$7)`, [uuid(), pid, tipo, titulo, d, arq.id, emBr(d, 19, 0), medicaId]);
    }
    if (idx === 0) {
      await db.q(`INSERT INTO notificacao (id, usuario_id, titulo, corpo, link, criado_em) VALUES ($1,$2,'Nova receita disponível','Comece a nova dose no sábado. Qualquer dúvida, me escreva por aqui.','/app/receitas',$3)`, [uuid(), uid, emBr(dataRec, 18, 31)]);
      await db.q(`INSERT INTO notificacao (id, usuario_id, titulo, corpo, link, criado_em) VALUES ($1,$2,'A Dra. comentou seu exame','LDL melhorou, mas ainda acima da sua meta.','/app/exames',$3)`, [uuid(), uid, new Date(agora - 13 * DIA_MS)]);
    }
    await avaliarAlertas(db, pid, PADRAO.limiares);
  }
  await avaliarAusencias(db, PADRAO.limiares);
  // Histórico: alguns alertas antigos já resolvidos pela médica.
  const antigos = await db.q<{ id: string }>(`SELECT id FROM paciente WHERE nome IN ('Antônio Ferreira','Regina Couto','Patrícia Andrade')`);
  for (const [i, p] of antigos.entries()) {
    await db.q(`INSERT INTO alerta (id, paciente_id, regra, gravidade, detalhe, criado_em, resolvido_em, resolvido_por) VALUES ($1,$2,'pa_fora','atencao',$3,$4,$5,$6)`, [uuid(), p.id, ["PA 152/94 e 148/92 em duas medidas seguidas", "PA 146/91 e 144/90 em duas medidas seguidas", "PA 142/90 e 141/92 em duas medidas seguidas"][i], new Date(agora - (60 + i * 15) * DIA_MS), new Date(agora - (59 + i * 15) * DIA_MS), medicaId]);
  }
  console.log("[demo] pronto.");
}
