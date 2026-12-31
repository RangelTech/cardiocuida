/**
 * Painel da equipe: /api/e/*. A médica (e "equipe" clínica) vê tudo; a secretária vê cadastro, agenda, convites e
 * documentos, mas não registros clínicos nem exames.
 */
import type { Context } from "hono";
import { z } from "zod";
import { MAX_BYTES, guardarArquivo } from "../arquivos.ts";
import { avaliarAlertas, gravarConfig, lerConfig, type ConfigClinica } from "../clinica.ts";
import { aerobicoSemanas, atividadesSemana, consultas, documentos, exames, hojeBr, inicioSemana, linhaDoTempo, paciente, serie } from "../dados.ts";
import { detectarAssinatura } from "../pdf.ts";
import { conferirSenha, hashSenha, loginCanonico, problemaSenha, sha256, token, uuid } from "../seguranca.ts";
import type { App, Deps, Env } from "../app.ts";
import { ErroApi, auditar, corpo, naoEncontrado, notificar } from "../app.ts";
import { lerLinkVideo } from "../videos.ts";

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const CONVITE_DIAS = 14;

const clinico = (c: Context<Env>) => {
  const p = c.get("sessao").papel;
  if (p !== "medica" && p !== "equipe") throw new ErroApi(403, "sem_permissao", "Seu perfil não abre dados clínicos.");
};
const soMedica = (c: Context<Env>) => {
  if (c.get("sessao").papel !== "medica") throw new ErroApi(403, "sem_permissao", "Só a médica pode fazer isso.");
};

/** Classificação da PA (Diretrizes Brasileiras de Hipertensão 2020). */
export function classePa(pas: number, pad: number): string {
  if (pas >= 180 || pad >= 110) return "has3";
  if (pas >= 160 || pad >= 100) return "has2";
  if (pas >= 140 || pad >= 90) return "has1";
  if (pas >= 130 || pad >= 85) return "pre";
  if (pas >= 120 || pad >= 80) return "normal";
  return "otima";
}

const PacienteDados = z.object({
  nome: z.string().trim().min(3, "Nome muito curto").max(120),
  nascimento: z.string().regex(DIA).nullable().optional(),
  sexo: z.enum(["F", "M"]).nullable().optional(),
  celular: z.string().trim().max(20).nullable().optional(),
  email: z.string().trim().max(200).nullable().optional(),
  altura_cm: z.number().min(100).max(230).nullable().optional(),
  plano: z.enum(["semestral", "anual"]).nullable().optional(),
  plano_inicio: z.string().regex(DIA).nullable().optional(),
  objetivos: z.array(z.string().trim().min(2).max(60)).max(6).optional(),
  meta_pas: z.number().int().min(100).max(160).optional(),
  meta_pad: z.number().int().min(60).max(100).optional(),
  meta_peso: z.number().min(30).max(300).nullable().optional(),
  meta_cintura: z.number().min(40).max(200).nullable().optional(),
  meta_ldl: z.number().min(20).max(300).nullable().optional(),
  meta_aerobico_min: z.number().int().min(0).max(1000).optional(),
  observacoes: z.string().trim().max(2000).nullable().optional(),
});

export function registrarEquipe(app: App, { db, armazem }: Deps) {
  const existe = async (id: string) => {
    const p = await db.um<{ id: string; usuario_id: string | null; nome: string }>(`SELECT id, usuario_id, nome FROM paciente WHERE id = $1`, [id]);
    if (!p) throw naoEncontrado("Paciente");
    return p;
  };

  // ---------- Visão geral ----------
  app.get("/api/e/visao", async (c) => {
    const s = c.get("sessao");
    const ver = s.papel !== "secretaria";
    const ativos = await db.um<{ n: number; app: number }>(`SELECT count(*)::int AS n, count(*) FILTER (WHERE u.senha_hash IS NOT NULL)::int AS app FROM paciente p LEFT JOIN usuario u ON u.id = p.usuario_id WHERE p.ativo`);
    const consultas7 = await db.q(`SELECT k.id, k.inicio, k.tipo, k.status, p.id AS paciente_id, p.nome FROM consulta k JOIN paciente p ON p.id = k.paciente_id WHERE k.inicio BETWEEN now() AND now() + interval '7 days' AND k.status IN ('agendada','confirmada') ORDER BY k.inicio LIMIT 12`);
    if (!ver) return c.json({ ativos, consultas7, restrito: true });
    const medias = await db.q<{ paciente_id: string; pas: number; pad: number }>(`SELECT paciente_id, round(avg(pas))::int AS pas, round(avg(pad))::int AS pad FROM registro_pa WHERE medido_em > now() - interval '7 days' GROUP BY 1`);
    const metas = new Map((await db.q<{ id: string; meta_pas: number; meta_pad: number }>(`SELECT id, meta_pas, meta_pad FROM paciente WHERE ativo`)).map((p) => [p.id, p]));
    const foraMeta = medias.filter((m) => { const p = metas.get(m.paciente_id); return p && (m.pas > p.meta_pas || m.pad > p.meta_pad); }).length;
    const classes: Record<string, number> = { otima: 0, normal: 0, pre: 0, has1: 0, has2: 0, has3: 0 };
    for (const m of medias) classes[classePa(m.pas, m.pad)]!++;
    const examesNovos = await db.um<{ n: number }>(`SELECT count(*)::int AS n FROM exame WHERE visto_em IS NULL AND enviado_por = 'paciente'`);
    const semRegistro = await db.um<{ n: number }>(`SELECT count(*)::int AS n FROM alerta WHERE regra = 'sem_registro' AND resolvido_em IS NULL`);
    const alertas = await db.q(`SELECT a.id, a.regra, a.gravidade, a.detalhe, a.criado_em, p.id AS paciente_id, p.nome FROM alerta a JOIN paciente p ON p.id = a.paciente_id WHERE a.resolvido_em IS NULL ORDER BY CASE a.gravidade WHEN 'urgente' THEN 0 WHEN 'atencao' THEN 1 ELSE 2 END, a.criado_em DESC LIMIT 20`);
    const porDia = await db.q(
      `SELECT d::date::text AS dia,
              (SELECT count(*) FROM registro_pa WHERE (medido_em AT TIME ZONE 'America/Sao_Paulo')::date = d::date)::int AS pa,
              (SELECT count(*) FROM registro_medida WHERE (medido_em AT TIME ZONE 'America/Sao_Paulo')::date = d::date)::int AS medidas
         FROM generate_series((now() AT TIME ZONE 'America/Sao_Paulo')::date - 29, (now() AT TIME ZONE 'America/Sao_Paulo')::date, interval '1 day') d ORDER BY 1`,
    );
    const semana = inicioSemana(hojeBr());
    // Adesão: por paciente, minutos de aeróbico na semana ÷ meta (teto 100%); média por plano.
    const porPac = await db.q<{ plano: string; meta: number; min: number }>(
      `SELECT coalesce(p.plano, 'sem plano') AS plano, p.meta_aerobico_min AS meta,
              coalesce((SELECT sum(coalesce(ff.minutos, a.minutos, 0)) FROM atividade_feita ff JOIN atividade a ON a.id = ff.atividade_id WHERE a.paciente_id = p.id AND a.tipo = 'aerobico' AND ff.dia >= $1), 0)::int AS min
         FROM paciente p WHERE p.ativo AND p.meta_aerobico_min > 0`,
      [semana],
    );
    const grupos = new Map<string, number[]>();
    for (const x of porPac) grupos.set(x.plano, [...(grupos.get(x.plano) ?? []), Math.min(1, x.min / x.meta)]);
    const adesao = [...grupos.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([plano, l]) => ({ plano, pacientes: l.length, pct: Math.round((100 * l.reduce((s, v) => s + v, 0)) / l.length) }));
    // Evolução média de peso da carteira (variação desde o primeiro registro), por semana, 26 semanas.
    const pesoCarteira = await db.q(
      `WITH base AS (SELECT paciente_id, peso, medido_em, first_value(peso) OVER (PARTITION BY paciente_id ORDER BY medido_em) AS p0 FROM registro_medida WHERE peso IS NOT NULL)
       SELECT to_char(date_trunc('week', medido_em AT TIME ZONE 'America/Sao_Paulo'), 'YYYY-MM-DD') AS semana, round(avg(peso - p0)::numeric, 2) AS variacao, count(DISTINCT paciente_id)::int AS n
         FROM base WHERE medido_em > now() - interval '182 days' GROUP BY 1 ORDER BY 1`,
    );
    return c.json({ ativos, foraMeta, comMedia: medias.length, classes, examesNovos: examesNovos?.n ?? 0, semRegistro: semRegistro?.n ?? 0, alertas, porDia, adesao, consultas7, pesoCarteira });
  });

  // ---------- Pacientes ----------
  app.get("/api/e/pacientes", async (c) => {
    const ver = c.get("sessao").papel !== "secretaria";
    const semana = inicioSemana(hojeBr());
    const r = await db.q(
      `SELECT p.id, p.nome, p.nascimento, p.sexo, p.celular, p.email, p.plano, p.plano_inicio, p.objetivos, p.ativo, p.meta_pas, p.meta_pad, p.meta_aerobico_min, p.altura_cm,
              (u.senha_hash IS NOT NULL) AS ativou, (u.convite_token IS NOT NULL AND u.convite_expira > now()) AS convite_pendente, u.ultimo_acesso,
              pa.pas, pa.pad, pa.n AS pa_n,
              pe.peso, pe.peso_30, ci.cintura, ci.cintura_30,
              ae.minutos AS aerobico_semana,
              greatest((SELECT max(medido_em) FROM registro_pa WHERE paciente_id = p.id), (SELECT max(medido_em) FROM registro_medida WHERE paciente_id = p.id)) AS ultimo_envio,
              (SELECT count(*)::int FROM alerta WHERE paciente_id = p.id AND resolvido_em IS NULL) AS alertas,
              (SELECT count(*)::int FROM exame WHERE paciente_id = p.id AND visto_em IS NULL AND enviado_por = 'paciente') AS exames_pendentes,
              (SELECT min(inicio) FROM consulta WHERE paciente_id = p.id AND inicio > now() AND status IN ('agendada','confirmada')) AS proxima_consulta
         FROM paciente p LEFT JOIN usuario u ON u.id = p.usuario_id
         LEFT JOIN LATERAL (SELECT round(avg(pas))::int AS pas, round(avg(pad))::int AS pad, count(*)::int AS n FROM registro_pa WHERE paciente_id = p.id AND medido_em > now() - interval '7 days') pa ON true
         LEFT JOIN LATERAL (SELECT (SELECT peso FROM registro_medida WHERE paciente_id = p.id AND peso IS NOT NULL ORDER BY medido_em DESC LIMIT 1) AS peso,
                                   (SELECT peso FROM registro_medida WHERE paciente_id = p.id AND peso IS NOT NULL AND medido_em <= now() - interval '30 days' ORDER BY medido_em DESC LIMIT 1) AS peso_30) pe ON true
         LEFT JOIN LATERAL (SELECT (SELECT cintura FROM registro_medida WHERE paciente_id = p.id AND cintura IS NOT NULL ORDER BY medido_em DESC LIMIT 1) AS cintura,
                                   (SELECT cintura FROM registro_medida WHERE paciente_id = p.id AND cintura IS NOT NULL AND medido_em <= now() - interval '30 days' ORDER BY medido_em DESC LIMIT 1) AS cintura_30) ci ON true
         LEFT JOIN LATERAL (SELECT sum(coalesce(f.minutos, a.minutos, 0))::int AS minutos FROM atividade_feita f JOIN atividade a ON a.id = f.atividade_id WHERE a.paciente_id = p.id AND a.tipo = 'aerobico' AND f.dia >= $1) ae ON true
        ORDER BY p.ativo DESC, p.nome`,
      [semana],
    );
    if (!ver) return c.json(r.map((x) => ({ ...x, pas: null, pad: null, pa_n: null, peso: null, peso_30: null, cintura: null, cintura_30: null, aerobico_semana: null, alertas: null, exames_pendentes: null })));
    return c.json(r);
  });

  app.post("/api/e/pacientes", async (c) => {
    const b = await corpo(c, PacienteDados.extend({ convidar: z.boolean().default(true) }));
    if (!b.celular && !b.email) throw new ErroApi(422, "contato", "Informe o celular ou o e-mail do paciente (vira o login).");
    const login = loginCanonico(b.email || b.celular!);
    const ja = await db.um(`SELECT id FROM usuario WHERE login = $1`, [login]);
    if (ja) throw new ErroApi(409, "login_existe", "Já existe um acesso com esse e-mail/celular.");
    const uid = uuid();
    const id = uuid();
    const t = token(24);
    await db.tx(async (tx) => {
      await tx.q(`INSERT INTO usuario (id, nome, login, papel, convite_token, convite_expira) VALUES ($1,$2,$3,'paciente',$4, now() + make_interval(days => $5))`, [uid, b.nome, login, sha256(t), CONVITE_DIAS]);
      await tx.q(
        `INSERT INTO paciente (id, usuario_id, nome, nascimento, sexo, celular, email, altura_cm, plano, plano_inicio, objetivos, meta_pas, meta_pad, meta_peso, meta_cintura, meta_ldl, meta_aerobico_min, observacoes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,coalesce($12,130),coalesce($13,80),$14,$15,$16,coalesce($17,150),$18)`,
        [id, uid, b.nome, b.nascimento ?? null, b.sexo ?? null, b.celular ?? null, b.email || null, b.altura_cm ?? null, b.plano ?? null, b.plano_inicio ?? null, b.objetivos ?? [], b.meta_pas ?? null, b.meta_pad ?? null, b.meta_peso ?? null, b.meta_cintura ?? null, b.meta_ldl ?? null, b.meta_aerobico_min ?? null, b.observacoes ?? null],
      );
    });
    await auditar(db, c, "cadastrou_paciente", "paciente", id, id);
    return c.json({ id, convite: `/convite/${t}`, login });
  });

  app.get("/api/e/pacientes/:id", async (c) => {
    const id = c.req.param("id");
    const p = await paciente(db, id);
    if (!p) throw naoEncontrado("Paciente");
    const ver = c.get("sessao").papel !== "secretaria";
    await auditar(db, c, "abriu_ficha", "paciente", id, id);
    const base = { paciente: p, consultas: await consultas(db, id), documentos: await documentos(db, id) };
    if (!ver) return c.json({ ...base, restrito: true });
    const semana = c.req.query("semana");
    return c.json({
      ...base,
      ...(await serie(db, id, 730)),
      exames: await exames(db, id),
      atividades: await atividadesSemana(db, id, semana && DIA.test(semana) ? inicioSemana(semana) : inicioSemana(hojeBr())),
      historico_aerobico: await aerobicoSemanas(db, id, 12),
      alertas: await db.q(`SELECT id, regra, gravidade, detalhe, criado_em, resolvido_em FROM alerta WHERE paciente_id = $1 ORDER BY criado_em DESC LIMIT 30`, [id]),
      linha: await linhaDoTempo(db, id),
      acessos: await db.q(`SELECT a.acao, a.alvo, a.em, u.nome FROM auditoria a LEFT JOIN usuario u ON u.id = a.usuario_id WHERE a.paciente_id = $1 ORDER BY a.em DESC LIMIT 40`, [id]),
      hoje: hojeBr(),
    });
  });

  app.patch("/api/e/pacientes/:id", async (c) => {
    const id = c.req.param("id");
    await existe(id);
    const b = await corpo(c, PacienteDados.partial().extend({ ativo: z.boolean().optional() }));
    const campos = Object.entries(b).filter(([, v]) => v !== undefined);
    if (!campos.length) return c.json({ ok: true });
    if (c.get("sessao").papel === "secretaria" && campos.some(([k]) => k.startsWith("meta_") || k === "observacoes")) throw new ErroApi(403, "sem_permissao", "Metas e observações clínicas são da médica.");
    const sets = campos.map(([k], i) => `${k} = $${i + 2}`).join(", ");
    await db.q(`UPDATE paciente SET ${sets} WHERE id = $1`, [id, ...campos.map(([, v]) => v)]);
    if (b.nome) await db.q(`UPDATE usuario SET nome = $2 WHERE id = (SELECT usuario_id FROM paciente WHERE id = $1)`, [id, b.nome]);
    await auditar(db, c, "editou_paciente", "paciente", id, id);
    return c.json({ ok: true });
  });

  /** Gera (ou renova) o convite de primeiro acesso. Devolve o link para enviar por WhatsApp/e-mail. */
  app.post("/api/e/pacientes/:id/convite", async (c) => {
    const p = await existe(c.req.param("id"));
    if (!p.usuario_id) throw new ErroApi(409, "sem_acesso", "Esse paciente excluiu a conta. Cadastre de novo para convidar.");
    const t = token(24);
    await db.q(`UPDATE usuario SET convite_token = $2, convite_expira = now() + make_interval(days => $3) WHERE id = $1`, [p.usuario_id, sha256(t), CONVITE_DIAS]);
    await auditar(db, c, "gerou_convite", "paciente", p.id, p.id);
    return c.json({ convite: `/convite/${t}`, validade_dias: CONVITE_DIAS });
  });

  app.post("/api/e/pacientes/:id/lembrete", async (c) => {
    const p = await existe(c.req.param("id"));
    const b = await corpo(c, z.object({ mensagem: z.string().trim().min(3).max(300).optional() }));
    await notificar(db, p.usuario_id, "Lembrete da sua médica", b.mensagem ?? "Que tal registrar sua pressão e seu peso hoje? Assim acompanho sua evolução de perto.", "/app/registros");
    await auditar(db, c, "enviou_lembrete", "paciente", p.id, p.id);
    return c.json({ ok: true });
  });

  // ---------- Documentos (receitas etc.) ----------
  app.post("/api/e/documentos/conferir", async (c) => {
    const f = await c.req.parseBody();
    const arq = f["arquivo"];
    if (!(arq instanceof File)) throw new ErroApi(422, "sem_arquivo", "Escolha o PDF.");
    const buf = Buffer.from(await arq.arrayBuffer());
    if (buf.subarray(0, 5).toString("latin1") !== "%PDF-") return c.json({ pdf: false, assinado: false, icp: false, detalhe: "O arquivo não é um PDF." });
    return c.json({ pdf: true, ...detectarAssinatura(buf), tamanho: buf.length, sha256: sha256(buf) });
  });

  app.post("/api/e/pacientes/:id/documentos", async (c) => {
    const p = await existe(c.req.param("id"));
    const f = await c.req.parseBody();
    const arq = f["arquivo"];
    if (!(arq instanceof File)) throw new ErroApi(422, "sem_arquivo", "Anexe o PDF assinado.");
    if (arq.size > MAX_BYTES) throw new ErroApi(413, "grande", "Arquivo grande demais (até 10 MB).");
    const tipo = String(f["tipo"] ?? "receita");
    if (!["receita", "plano_alimentar", "pedido_exames", "atestado", "orientacao", "outro"].includes(tipo)) throw new ErroApi(422, "tipo", "Tipo inválido.");
    const titulo = String(f["titulo"] ?? "").trim().slice(0, 120);
    if (titulo.length < 3) throw new ErroApi(422, "titulo", "Dê um título ao documento.");
    const data = String(f["data"] ?? hojeBr());
    const validade = String(f["validade"] ?? "") || null;
    if (!DIA.test(data) || (validade && !DIA.test(validade))) throw new ErroApi(422, "data", "Data inválida.");
    let itens: unknown = [];
    try { itens = JSON.parse(String(f["itens"] ?? "[]")); } catch { itens = []; }
    const itensOk = z.array(z.object({ nome: z.string().trim().min(1).max(120), uso: z.string().trim().max(240).default("") })).max(20).safeParse(itens);
    const buf = Buffer.from(await arq.arrayBuffer());
    const sig = buf.subarray(0, 5).toString("latin1") === "%PDF-" ? detectarAssinatura(buf) : { assinado: false, icp: false, detalhe: "" };
    let g;
    try { g = await guardarArquivo(db, armazem, arq.name, buf); } catch { throw new ErroApi(415, "tipo", "Envie um PDF (ou imagem) válido."); }
    const novo = uuid();
    const recado = String(f["recado"] ?? "").trim().slice(0, 600) || null;
    await db.q(
      `INSERT INTO documento (id, paciente_id, tipo, titulo, data, validade, itens, recado, arquivo_id, assinatura_icp, assinatura_detalhe, criado_por) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12)`,
      [novo, p.id, tipo, titulo, data, validade, JSON.stringify(itensOk.success ? itensOk.data : []), recado, g.id, sig.icp, sig.detalhe || null, c.get("sessao").usuarioId],
    );
    if (String(f["notificar"] ?? "1") === "1") await notificar(db, p.usuario_id, `Novo documento: ${titulo}`, recado, "/app/receitas");
    await auditar(db, c, "enviou_documento", "documento", novo, p.id);
    return c.json({ id: novo, sha256: g.sha256, assinatura: sig });
  });

  app.get("/api/e/documentos", async (c) => {
    return c.json(await db.q(`SELECT d.id, d.tipo, d.titulo, d.data, d.validade, d.assinatura_icp, d.lido_em, d.criado_em, d.arquivo_id, p.id AS paciente_id, p.nome FROM documento d JOIN paciente p ON p.id = d.paciente_id ORDER BY d.criado_em DESC LIMIT 200`));
  });

  app.delete("/api/e/documentos/:id", async (c) => {
    soMedica(c);
    const r = await db.q<{ paciente_id: string }>(`DELETE FROM documento WHERE id = $1 RETURNING paciente_id`, [c.req.param("id")]);
    if (!r.length) throw naoEncontrado("Documento");
    await auditar(db, c, "removeu_documento", "documento", c.req.param("id"), r[0]!.paciente_id);
    return c.json({ ok: true });
  });

  // ---------- Exames ----------
  app.get("/api/e/exames", async (c) => {
    clinico(c);
    const pend = c.req.query("pendentes") === "1";
    return c.json(await db.q(
      `SELECT e.id, e.categoria, e.titulo, e.data, e.enviado_por, e.visto_em, e.comentario, e.criado_em, e.arquivo_id, a.mime, p.id AS paciente_id, p.nome,
              (SELECT count(*)::int FROM exame_resultado WHERE exame_id = e.id) AS resultados
         FROM exame e JOIN paciente p ON p.id = e.paciente_id LEFT JOIN arquivo a ON a.id = e.arquivo_id
        ${pend ? "WHERE e.visto_em IS NULL" : ""} ORDER BY e.visto_em IS NULL DESC, e.criado_em DESC LIMIT 300`,
    ));
  });

  app.post("/api/e/pacientes/:id/exames", async (c) => {
    clinico(c);
    const p = await existe(c.req.param("id"));
    const f = await c.req.parseBody();
    const arq = f["arquivo"];
    const categoria = String(f["categoria"] ?? "laboratorio");
    const titulo = String(f["titulo"] ?? "").trim().slice(0, 120) || "Exames laboratoriais";
    const data = String(f["data"] ?? hojeBr());
    if (!DIA.test(data)) throw new ErroApi(422, "data", "Data inválida.");
    let arquivoId: string | null = null;
    if (arq instanceof File) {
      try { arquivoId = (await guardarArquivo(db, armazem, arq.name, Buffer.from(await arq.arrayBuffer()))).id; } catch { throw new ErroApi(415, "tipo", "Envie uma foto ou PDF válido (até 10 MB)."); }
    }
    const novo = uuid();
    await db.q(`INSERT INTO exame (id, paciente_id, categoria, titulo, data, arquivo_id, enviado_por, visto_em) VALUES ($1,$2,$3,$4,$5,$6,'equipe', now())`, [novo, p.id, categoria, titulo, data, arquivoId]);
    await auditar(db, c, "anexou_exame", "exame", novo, p.id);
    return c.json({ id: novo });
  });

  /** Marcar visto, comentar e digitar os resultados (sem leitura automática: a médica digita). */
  app.patch("/api/e/exames/:id", async (c) => {
    clinico(c);
    const id = c.req.param("id");
    const e = await db.um<{ paciente_id: string; comentario: string | null }>(`SELECT paciente_id, comentario FROM exame WHERE id = $1`, [id]);
    if (!e) throw naoEncontrado("Exame");
    const b = await corpo(c, z.object({
      visto: z.boolean().optional(),
      comentario: z.string().trim().max(2000).nullable().optional(),
      titulo: z.string().trim().min(2).max(120).optional(),
      categoria: z.enum(["laboratorio", "imagem", "outro"]).optional(),
      resultados: z.array(z.object({ analito: z.string().trim().min(1).max(80), valor: z.number(), unidade: z.string().trim().max(20).default(""), ref_min: z.number().nullable().optional(), ref_max: z.number().nullable().optional() })).max(60).optional(),
      notificar: z.boolean().default(true),
    }));
    await db.tx(async (t) => {
      if (b.visto !== undefined) await t.q(`UPDATE exame SET visto_em = CASE WHEN $2::boolean THEN coalesce(visto_em, now()) ELSE NULL END WHERE id = $1`, [id, b.visto]);
      if (b.titulo) await t.q(`UPDATE exame SET titulo = $2 WHERE id = $1`, [id, b.titulo]);
      if (b.categoria) await t.q(`UPDATE exame SET categoria = $2 WHERE id = $1`, [id, b.categoria]);
      if (b.comentario !== undefined) await t.q(`UPDATE exame SET comentario = $2::text, comentado_em = CASE WHEN $2::text IS NULL THEN NULL ELSE now() END, visto_em = coalesce(visto_em, now()) WHERE id = $1`, [id, b.comentario || null]);
      if (b.resultados) {
        await t.q(`DELETE FROM exame_resultado WHERE exame_id = $1`, [id]);
        let i = 0;
        for (const r of b.resultados) await t.q(`INSERT INTO exame_resultado (id, exame_id, analito, valor, unidade, ref_min, ref_max, ordem) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [uuid(), id, r.analito, r.valor, r.unidade, r.ref_min ?? null, r.ref_max ?? null, i++]);
      }
    });
    if (b.comentario && b.comentario !== e.comentario && b.notificar) {
      const u = await db.um<{ usuario_id: string | null }>(`SELECT usuario_id FROM paciente WHERE id = $1`, [e.paciente_id]);
      await notificar(db, u?.usuario_id ?? null, "A Dra. comentou seu exame", b.comentario.slice(0, 140), "/app/exames");
    }
    await auditar(db, c, "atualizou_exame", "exame", id, e.paciente_id);
    return c.json({ ok: true });
  });

  // ---------- Atividades ----------
  const Atividade = z.object({
    titulo: z.string().trim().min(2).max(80),
    detalhe: z.string().trim().max(200).nullable().optional(),
    tipo: z.enum(["aerobico", "forca", "habito"]),
    minutos: z.number().int().min(1).max(600).nullable().optional(),
    dias: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  });
  app.post("/api/e/pacientes/:id/atividades", async (c) => {
    clinico(c);
    const p = await existe(c.req.param("id"));
    const b = await corpo(c, Atividade);
    const novo = uuid();
    const ordem = await db.um<{ n: number }>(`SELECT coalesce(max(ordem), 0) + 1 AS n FROM atividade WHERE paciente_id = $1`, [p.id]);
    await db.q(`INSERT INTO atividade (id, paciente_id, titulo, detalhe, tipo, minutos, dias, ordem) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [novo, p.id, b.titulo, b.detalhe ?? null, b.tipo, b.minutos ?? null, b.dias, ordem?.n ?? 0]);
    return c.json({ id: novo });
  });
  app.patch("/api/e/atividades/:id", async (c) => {
    clinico(c);
    const b = await corpo(c, Atividade.partial().extend({ ativo: z.boolean().optional() }));
    const campos = Object.entries(b).filter(([, v]) => v !== undefined);
    if (campos.length) await db.q(`UPDATE atividade SET ${campos.map(([k], i) => `${k} = $${i + 2}`).join(", ")} WHERE id = $1`, [c.req.param("id"), ...campos.map(([, v]) => v)]);
    return c.json({ ok: true });
  });

  // ---------- Consultas ----------
  app.get("/api/e/consultas", async (c) => {
    const de = c.req.query("de") ?? hojeBr();
    const ate = c.req.query("ate") ?? de;
    if (!DIA.test(de) || !DIA.test(ate)) throw new ErroApi(422, "data", "Período inválido.");
    return c.json(await db.q(
      `SELECT k.id, k.inicio, k.duracao_min, k.tipo, k.status, k.observacao, p.id AS paciente_id, p.nome, p.plano, p.celular
         FROM consulta k JOIN paciente p ON p.id = k.paciente_id
        WHERE (k.inicio AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $1 AND $2 ORDER BY k.inicio`,
      [de, ate],
    ));
  });
  app.post("/api/e/consultas", async (c) => {
    const b = await corpo(c, z.object({ paciente_id: z.string().uuid(), inicio: z.string().datetime({ offset: true }), duracao_min: z.number().int().min(10).max(240).default(50), tipo: z.enum(["primeira", "retorno", "avaliacao", "online"]), observacao: z.string().trim().max(300).nullable().optional() }));
    const p = await existe(b.paciente_id);
    const ini = new Date(b.inicio);
    const fim = new Date(ini.getTime() + b.duracao_min * 60e3);
    const choque = await db.um<{ nome: string }>(
      `SELECT p.nome FROM consulta k JOIN paciente p ON p.id = k.paciente_id WHERE k.status IN ('agendada','confirmada') AND k.inicio < $2 AND k.inicio + make_interval(mins => k.duracao_min) > $1 LIMIT 1`,
      [ini, fim],
    );
    if (choque) throw new ErroApi(409, "choque", `Horário ocupado (${choque.nome}).`);
    const novo = uuid();
    await db.q(`INSERT INTO consulta (id, paciente_id, inicio, duracao_min, tipo, observacao) VALUES ($1,$2,$3,$4,$5,$6)`, [novo, p.id, ini, b.duracao_min, b.tipo, b.observacao ?? null]);
    const quando = ini.toLocaleString("pt-BR", { weekday: "long", day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
    await notificar(db, p.usuario_id, "Consulta agendada", `Sua consulta ficou para ${quando}. Confirme sua presença no app.`, "/app");
    return c.json({ id: novo });
  });
  app.patch("/api/e/consultas/:id", async (c) => {
    const b = await corpo(c, z.object({ status: z.enum(["agendada", "confirmada", "realizada", "cancelada", "faltou"]).optional(), inicio: z.string().datetime({ offset: true }).optional(), observacao: z.string().trim().max(300).nullable().optional() }));
    const r = await db.q(`UPDATE consulta SET status = coalesce($2::text, status), inicio = coalesce($3::timestamptz, inicio), observacao = CASE WHEN $5::boolean THEN $4::text ELSE observacao END WHERE id = $1 RETURNING id`, [c.req.param("id"), b.status ?? null, b.inicio ?? null, b.observacao ?? null, b.observacao !== undefined]);
    if (!r.length) throw naoEncontrado("Consulta");
    return c.json({ ok: true });
  });

  // ---------- Alertas ----------
  app.get("/api/e/alertas", async (c) => {
    clinico(c);
    const todos = c.req.query("todos") === "1";
    return c.json(await db.q(
      `SELECT a.id, a.regra, a.gravidade, a.detalhe, a.criado_em, a.resolvido_em, r.nome AS resolvido_por, p.id AS paciente_id, p.nome, p.plano
         FROM alerta a JOIN paciente p ON p.id = a.paciente_id LEFT JOIN usuario r ON r.id = a.resolvido_por
        ${todos ? "" : "WHERE a.resolvido_em IS NULL"} ORDER BY a.resolvido_em IS NULL DESC, CASE a.gravidade WHEN 'urgente' THEN 0 WHEN 'atencao' THEN 1 ELSE 2 END, a.criado_em DESC LIMIT 300`,
    ));
  });
  app.post("/api/e/alertas/resolver", async (c) => {
    clinico(c);
    const b = await corpo(c, z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }));
    await db.q(`UPDATE alerta SET resolvido_em = now(), resolvido_por = $2 WHERE id = ANY($1::uuid[]) AND resolvido_em IS NULL`, [b.ids, c.get("sessao").usuarioId]);
    return c.json({ ok: true });
  });

  // ---------- Relatórios ----------
  app.get("/api/e/relatorios", async (c) => {
    clinico(c);
    const de = c.req.query("de") ?? "";
    const ate = c.req.query("ate") ?? hojeBr();
    const plano = c.req.query("plano") ?? "";
    if (!DIA.test(de) || !DIA.test(ate)) throw new ErroApi(422, "periodo", "Escolha o período.");
    const filtroPlano = plano === "semestral" || plano === "anual" ? plano : null;
    const pac = await db.q<{ id: string; nome: string; plano: string | null; meta_pas: number; meta_pad: number; meta_aerobico_min: number }>(
      `SELECT id, nome, plano, meta_pas, meta_pad, meta_aerobico_min FROM paciente WHERE ativo AND ($1::text IS NULL OR plano = $1) ORDER BY nome`,
      [filtroPlano],
    );
    const ids = pac.map((p) => p.id);
    const pa = await db.q<{ paciente_id: string; pas: number; pad: number; n: number; dentro: number }>(
      `SELECT r.paciente_id, round(avg(r.pas))::int AS pas, round(avg(r.pad))::int AS pad, count(*)::int AS n,
              count(*) FILTER (WHERE r.pas <= p.meta_pas AND r.pad <= p.meta_pad)::int AS dentro
         FROM registro_pa r JOIN paciente p ON p.id = r.paciente_id
        WHERE r.paciente_id = ANY($1::uuid[]) AND (r.medido_em AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2 AND $3 GROUP BY 1`,
      [ids, de, ate],
    );
    const peso = await db.q<{ paciente_id: string; ini: number; fim: number }>(
      `SELECT paciente_id, (array_agg(peso ORDER BY medido_em))[1] AS ini, (array_agg(peso ORDER BY medido_em DESC))[1] AS fim
         FROM registro_medida WHERE peso IS NOT NULL AND paciente_id = ANY($1::uuid[]) AND (medido_em AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2 AND $3 GROUP BY 1`,
      [ids, de, ate],
    );
    const cintura = await db.q<{ paciente_id: string; ini: number; fim: number }>(
      `SELECT paciente_id, (array_agg(cintura ORDER BY medido_em))[1] AS ini, (array_agg(cintura ORDER BY medido_em DESC))[1] AS fim
         FROM registro_medida WHERE cintura IS NOT NULL AND paciente_id = ANY($1::uuid[]) AND (medido_em AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2 AND $3 GROUP BY 1`,
      [ids, de, ate],
    );
    const aerobico = await db.q<{ paciente_id: string; minutos: number }>(
      `SELECT a.paciente_id, sum(coalesce(f.minutos, a.minutos, 0))::int AS minutos FROM atividade_feita f JOIN atividade a ON a.id = f.atividade_id
        WHERE a.tipo = 'aerobico' AND a.paciente_id = ANY($1::uuid[]) AND f.dia BETWEEN $2 AND $3 GROUP BY 1`,
      [ids, de, ate],
    );
    const consultasP = await db.q<{ status: string; n: number }>(
      `SELECT status, count(*)::int AS n FROM consulta WHERE paciente_id = ANY($1::uuid[]) AND (inicio AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2 AND $3 GROUP BY 1`,
      [ids, de, ate],
    );
    const examesP = await db.um<{ recebidos: number; pendentes: number }>(
      `SELECT count(*)::int AS recebidos, count(*) FILTER (WHERE visto_em IS NULL)::int AS pendentes FROM exame WHERE enviado_por = 'paciente' AND paciente_id = ANY($1::uuid[]) AND (criado_em AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2 AND $3`,
      [ids, de, ate],
    );
    const semanas = Math.max(1, (Date.parse(ate) - Date.parse(de)) / (7 * 86400e3));
    const m = <T extends { paciente_id: string }>(l: T[]) => new Map(l.map((x) => [x.paciente_id, x]));
    const mpa = m(pa), mpe = m(peso), mci = m(cintura), mae = m(aerobico);
    const linhas = pac.map((p) => {
      const a = mpa.get(p.id), w = mpe.get(p.id), ci = mci.get(p.id), ae = mae.get(p.id);
      return {
        id: p.id, nome: p.nome, plano: p.plano,
        pa_media: a ? `${a.pas}/${a.pad}` : null, pas: a?.pas ?? null, pad: a?.pad ?? null, medidas_pa: a?.n ?? 0,
        pct_dentro_meta: a && a.n ? Math.round((100 * a.dentro) / a.n) : null,
        classe: a ? classePa(a.pas, a.pad) : null,
        peso_ini: w?.ini ?? null, peso_fim: w?.fim ?? null, peso_var: w ? Math.round((w.fim - w.ini) * 10) / 10 : null,
        cintura_var: ci ? Math.round((ci.fim - ci.ini) * 10) / 10 : null,
        aerobico_min: ae?.minutos ?? 0,
        aerobico_pct: p.meta_aerobico_min ? Math.round((100 * (ae?.minutos ?? 0)) / (p.meta_aerobico_min * semanas)) : null,
      };
    });
    await auditar(db, c, "gerou_relatorio", "relatorio", `${de}..${ate}`, null);
    return c.json({ de, ate, plano: filtroPlano, linhas, consultas: consultasP, exames: examesP });
  });

  // ---------- Configurações ----------
  app.get("/api/e/config", async (c) => c.json(await lerConfig(db)));
  app.put("/api/e/config", async (c) => {
    soMedica(c);
    const L = z.object({ pa_pas: z.number().int().min(120).max(180), pa_pad: z.number().int().min(70).max(110), urg_pas: z.number().int().min(160).max(240), urg_pad: z.number().int().min(90).max(140), ganho_kg: z.number().min(0.5).max(10), ganho_dias: z.number().int().min(3).max(60), sem_registro_dias: z.number().int().min(3).max(90) });
    const b = await corpo(c, z.object({
      medica: z.string().trim().min(3).max(120), especialidade: z.string().trim().max(120), crm: z.string().trim().max(40), rqe: z.string().trim().max(40),
      cidade: z.string().trim().max(120), endereco: z.string().trim().max(240), telefone: z.string().trim().max(40), whatsapp: z.string().trim().max(20),
      instagram: z.string().trim().max(60), site: z.string().trim().max(200), horarios: z.string().trim().max(200), mapa_url: z.string().trim().max(500),
      limiares: L,
    }));
    const atual = await lerConfig(db);
    const novo: ConfigClinica = { ...atual, ...b };
    await gravarConfig(db, novo);
    return c.json(novo);
  });

  // ---------- Equipe (logins) ----------
  // Qualquer pessoa da equipe troca a própria senha (o acesso inicial é criado com senha provisória).
  app.post("/api/e/senha", async (c) => {
    const b = await corpo(c, z.object({ atual: z.string().max(200), nova: z.string().max(200) }));
    const id = c.get("sessao").usuarioId;
    const u = await db.um<{ senha_hash: string }>(`SELECT senha_hash FROM usuario WHERE id = $1`, [id]);
    if (!(await conferirSenha(b.atual, u?.senha_hash))) throw new ErroApi(403, "senha_atual", "Senha atual não confere.");
    const prob = problemaSenha(b.nova);
    if (prob) throw new ErroApi(422, "senha_fraca", prob);
    await db.q(`UPDATE usuario SET senha_hash = $2 WHERE id = $1`, [id, await hashSenha(b.nova)]);
    await auditar(db, c, "senha_trocada", "usuario", id, null);
    return c.json({ ok: true });
  });

  app.get("/api/e/equipe", async (c) => {
    soMedica(c);
    return c.json(await db.q(`SELECT id, nome, login, papel, ativo, ultimo_acesso FROM usuario WHERE papel <> 'paciente' ORDER BY nome`));
  });
  app.post("/api/e/equipe", async (c) => {
    soMedica(c);
    const b = await corpo(c, z.object({ nome: z.string().trim().min(3).max(120), login: z.string().trim().email(), papel: z.enum(["secretaria", "equipe"]), senha: z.string().max(200) }));
    const prob = problemaSenha(b.senha);
    if (prob) throw new ErroApi(422, "senha_fraca", prob);
    const ja = await db.um(`SELECT id FROM usuario WHERE login = $1`, [b.login.toLowerCase()]);
    if (ja) throw new ErroApi(409, "login_existe", "Já existe esse login.");
    const id = uuid();
    await db.q(`INSERT INTO usuario (id, nome, login, papel, senha_hash) VALUES ($1,$2,$3,$4,$5)`, [id, b.nome, b.login.toLowerCase(), b.papel, await hashSenha(b.senha)]);
    return c.json({ id });
  });

  // Atualiza alertas de todos os pacientes (botão "reavaliar" e rotina periódica).
  app.post("/api/e/alertas/reavaliar", async (c) => {
    clinico(c);
    const cfg = await lerConfig(db);
    for (const p of await db.q<{ id: string }>(`SELECT id FROM paciente WHERE ativo`)) await avaliarAlertas(db, p.id, cfg.limiares);
    return c.json({ ok: true });
  });

  // ---------- Vídeos do site (conteúdo público; qualquer perfil da equipe cadastra) ----------
  app.get("/api/e/videos", async (c) => {
    return c.json(await db.q(`SELECT id, plataforma, codigo, url, titulo, descricao, publicado, criado_em FROM video ORDER BY criado_em DESC`));
  });

  const VideoNovo = z.object({
    url: z.string().trim().min(10, "Cole o link do Instagram ou do YouTube").max(500),
    titulo: z.string().trim().min(3, "Título muito curto").max(120),
    descricao: z.string().trim().max(400).nullable().optional(),
  });
  app.post("/api/e/videos", async (c) => {
    const b = await corpo(c, VideoNovo);
    const v = lerLinkVideo(b.url);
    if (!v) throw new ErroApi(422, "link_video", "Esse link não é de um reel, carrossel ou vídeo do Instagram, nem de um vídeo do YouTube. Copie o link pelos três pontinhos do post, em Copiar link.");
    const ja = await db.um<{ id: string }>(`SELECT id FROM video WHERE plataforma = $1 AND codigo = $2`, [v.plataforma, v.codigo]);
    if (ja) throw new ErroApi(409, "video_repetido", "Esse conteúdo já está no site.");
    const id = uuid();
    await db.q(`INSERT INTO video (id, plataforma, codigo, url, titulo, descricao) VALUES ($1,$2,$3,$4,$5,$6)`, [id, v.plataforma, v.codigo, v.url, b.titulo, b.descricao || null]);
    await auditar(db, c, "publicou_video", "video", id, null);
    return c.json({ id });
  });

  const VideoEdicao = z.object({
    titulo: z.string().trim().min(3, "Título muito curto").max(120).optional(),
    descricao: z.string().trim().max(400).nullable().optional(),
    publicado: z.boolean().optional(),
  });
  app.patch("/api/e/videos/:id", async (c) => {
    const b = await corpo(c, VideoEdicao);
    const r = await db.q(
      `UPDATE video SET titulo = COALESCE($2, titulo), descricao = CASE WHEN $3::boolean THEN $4 ELSE descricao END, publicado = COALESCE($5, publicado) WHERE id = $1 RETURNING id`,
      [c.req.param("id"), b.titulo ?? null, b.descricao !== undefined, b.descricao || null, b.publicado ?? null],
    );
    if (!r.length) throw naoEncontrado("Vídeo");
    await auditar(db, c, "editou_video", "video", c.req.param("id"), null);
    return c.json({ ok: true });
  });

  app.delete("/api/e/videos/:id", async (c) => {
    const r = await db.q(`DELETE FROM video WHERE id = $1 RETURNING id`, [c.req.param("id")]);
    if (!r.length) throw naoEncontrado("Vídeo");
    await auditar(db, c, "removeu_video", "video", c.req.param("id"), null);
    return c.json({ ok: true });
  });
}
