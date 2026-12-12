/** Área do paciente: /api/p/*. Sempre filtrada pelo paciente da sessão. */
import { z } from "zod";
import { MAX_BYTES, guardarArquivo } from "../arquivos.ts";
import { avaliarAlertas, lerConfig } from "../clinica.ts";
import { aerobicoSemanas, atividadesSemana, consultas, documentos, exames, hojeBr, inicioSemana, linhaDoTempo, paciente, serie } from "../dados.ts";
import { conferirSenha, hashSenha, problemaSenha, uuid } from "../seguranca.ts";
import type { App, Deps } from "../app.ts";
import { ErroApi, auditar, corpo, ipDe, naoEncontrado, notificar, VERSAO_TERMOS } from "../app.ts";

const DIA = /^\d{4}-\d{2}-\d{2}$/;

export function registrarPaciente(app: App, { db, armazem }: Deps) {
  const pid = (c: { get: (k: "sessao") => { pacienteId: string | null } }) => c.get("sessao").pacienteId!;

  app.get("/api/p/resumo", async (c) => {
    const id = pid(c);
    const p = await paciente(db, id);
    if (!p) throw naoEncontrado("Paciente");
    const ultimaPa = await db.um(`SELECT pas, pad, pulso, momento, medido_em FROM registro_pa WHERE paciente_id = $1 ORDER BY medido_em DESC LIMIT 1`, [id]);
    const ultimoPeso = await db.um(`SELECT peso, medido_em FROM registro_medida WHERE paciente_id = $1 AND peso IS NOT NULL ORDER BY medido_em DESC LIMIT 1`, [id]);
    const ultimaCintura = await db.um(`SELECT cintura, medido_em FROM registro_medida WHERE paciente_id = $1 AND cintura IS NOT NULL ORDER BY medido_em DESC LIMIT 1`, [id]);
    const pesoInicial = await db.um(`SELECT peso, medido_em FROM registro_medida WHERE paciente_id = $1 AND peso IS NOT NULL ORDER BY medido_em LIMIT 1`, [id]);
    const media7 = await db.um(`SELECT round(avg(pas))::int AS pas, round(avg(pad))::int AS pad, count(*)::int AS n FROM registro_pa WHERE paciente_id = $1 AND medido_em > now() - interval '7 days'`, [id]);
    const proxima = await db.um(`SELECT id, inicio, tipo, status, duracao_min FROM consulta WHERE paciente_id = $1 AND inicio > now() AND status IN ('agendada','confirmada') ORDER BY inicio LIMIT 1`, [id]);
    const docNovo = await db.um(`SELECT id, titulo, tipo, data FROM documento WHERE paciente_id = $1 AND lido_em IS NULL ORDER BY criado_em DESC LIMIT 1`, [id]);
    const exameComentado = await db.um(`SELECT id, titulo, comentado_em FROM exame WHERE paciente_id = $1 AND comentado_em > now() - interval '10 days' ORDER BY comentado_em DESC LIMIT 1`, [id]);
    const hoje = hojeBr();
    const sem = await atividadesSemana(db, id, inicioSemana(hoje));
    const naoLidas = await db.um<{ n: number }>(`SELECT count(*)::int AS n FROM notificacao WHERE usuario_id = $1 AND lida_em IS NULL`, [c.get("sessao").usuarioId]);
    // Dias seguidos com algum registro (constância).
    const dias = await db.q<{ dia: string }>(
      `SELECT DISTINCT (medido_em AT TIME ZONE 'America/Sao_Paulo')::date::text AS dia FROM (SELECT medido_em FROM registro_pa WHERE paciente_id = $1 UNION ALL SELECT medido_em FROM registro_medida WHERE paciente_id = $1) x
        WHERE medido_em > now() - interval '120 days' ORDER BY 1 DESC`,
      [id],
    );
    const setDias = new Set(dias.map((d) => d.dia));
    let sequencia = 0;
    let cursor = setDias.has(hoje) ? hoje : new Date(Date.parse(`${hoje}T12:00:00Z`) - 86400e3).toISOString().slice(0, 10);
    while (setDias.has(cursor)) {
      sequencia++;
      cursor = new Date(Date.parse(`${cursor}T12:00:00Z`) - 86400e3).toISOString().slice(0, 10);
    }
    return c.json({ paciente: p, ultimaPa, media7, ultimoPeso, ultimaCintura, pesoInicial, proxima, docNovo, exameComentado, semana: sem, hoje, naoLidas: naoLidas?.n ?? 0, sequencia });
  });

  app.get("/api/p/saude", async (c) => {
    const dias = Math.min(Math.max(Number(c.req.query("dias") ?? 90) || 90, 7), 730);
    const id = pid(c);
    const p = await paciente(db, id);
    return c.json({ ...(await serie(db, id, dias)), metas: { pas: p?.meta_pas, pad: p?.meta_pad, peso: p?.meta_peso, cintura: p?.meta_cintura }, altura_cm: p?.altura_cm });
  });

  app.post("/api/p/pa", async (c) => {
    const b = await corpo(c, z.object({
      pas: z.number().int().min(60, "Sistólica muito baixa").max(260, "Sistólica muito alta"),
      pad: z.number().int().min(30, "Diastólica muito baixa").max(160, "Diastólica muito alta"),
      pulso: z.number().int().min(30).max(220).nullable().optional(),
      momento: z.enum(["manha", "tarde", "noite", "sintoma"]),
      sintoma: z.string().trim().max(300).optional(),
      medido_em: z.string().datetime({ offset: true }).optional(),
    }));
    if (b.pad >= b.pas) throw new ErroApi(422, "pa_invertida", "A diastólica (de baixo) precisa ser menor que a sistólica (de cima).");
    const id = pid(c);
    const quando = b.medido_em ? new Date(b.medido_em) : new Date();
    if (quando.getTime() > Date.now() + 5 * 60e3) throw new ErroApi(422, "futuro", "A data não pode ser no futuro.");
    const novo = uuid();
    await db.q(`INSERT INTO registro_pa (id, paciente_id, pas, pad, pulso, momento, sintoma, medido_em) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [novo, id, b.pas, b.pad, b.pulso ?? null, b.momento, b.sintoma || null, quando]);
    const cfg = await lerConfig(db);
    await avaliarAlertas(db, id, cfg.limiares);
    const L = cfg.limiares;
    const urgente = b.pas >= L.urg_pas || b.pad >= L.urg_pad;
    const alta = !urgente && (b.pas >= L.pa_pas || b.pad >= L.pa_pad);
    return c.json({ id: novo, aviso: urgente ? "urgente" : b.momento === "sintoma" ? "sintoma" : alta ? "alta" : null });
  });

  app.post("/api/p/medidas", async (c) => {
    const b = await corpo(c, z.object({
      peso: z.number().min(25).max(350).nullable().optional(),
      cintura: z.number().min(40).max(250).nullable().optional(),
      medido_em: z.string().datetime({ offset: true }).optional(),
    }));
    if (b.peso == null && b.cintura == null) throw new ErroApi(422, "vazio", "Informe o peso ou a cintura.");
    const id = pid(c);
    const novo = uuid();
    await db.q(`INSERT INTO registro_medida (id, paciente_id, peso, cintura, medido_em) VALUES ($1,$2,$3,$4,$5)`, [novo, id, b.peso ?? null, b.cintura ?? null, b.medido_em ? new Date(b.medido_em) : new Date()]);
    await avaliarAlertas(db, id, (await lerConfig(db)).limiares);
    return c.json({ id: novo });
  });

  // Apagar um registro feito por engano (só nas últimas 24 h; depois disso a médica já pode ter usado).
  app.delete("/api/p/registros/:tipo/:id", async (c) => {
    const tab = c.req.param("tipo") === "pa" ? "registro_pa" : c.req.param("tipo") === "medida" ? "registro_medida" : null;
    if (!tab) throw naoEncontrado();
    const r = await db.q(`DELETE FROM ${tab} WHERE id = $1 AND paciente_id = $2 AND criado_em > now() - interval '24 hours' RETURNING id`, [c.req.param("id"), pid(c)]);
    if (!r.length) throw new ErroApi(409, "nao_pode", "Só dá para apagar registros das últimas 24 horas.");
    return c.json({ ok: true });
  });

  app.get("/api/p/documentos", async (c) => c.json(await documentos(db, pid(c))));
  app.post("/api/p/documentos/:id/lido", async (c) => {
    await db.q(`UPDATE documento SET lido_em = coalesce(lido_em, now()) WHERE id = $1 AND paciente_id = $2`, [c.req.param("id"), pid(c)]);
    return c.json({ ok: true });
  });

  app.get("/api/p/exames", async (c) => c.json(await exames(db, pid(c))));

  app.post("/api/p/exames", async (c) => {
    const id = pid(c);
    const f = await c.req.parseBody();
    const arq = f["arquivo"];
    if (!(arq instanceof File)) throw new ErroApi(422, "sem_arquivo", "Escolha a foto ou o PDF do exame.");
    if (arq.size > MAX_BYTES) throw new ErroApi(413, "grande", "Arquivo grande demais (até 10 MB).");
    const categoria = String(f["categoria"] ?? "laboratorio");
    if (!["laboratorio", "imagem", "outro"].includes(categoria)) throw new ErroApi(422, "categoria", "Categoria inválida.");
    const titulo = String(f["titulo"] ?? "").trim().slice(0, 120) || (categoria === "imagem" ? "Exame de imagem" : "Exames laboratoriais");
    const data = String(f["data"] ?? hojeBr());
    if (!DIA.test(data) || data > hojeBr()) throw new ErroApi(422, "data", "Data do exame inválida.");
    let g;
    try { g = await guardarArquivo(db, armazem, arq.name, Buffer.from(await arq.arrayBuffer())); } catch (e) {
      throw new ErroApi(415, "tipo", (e as Error).message === "tamanho" ? "Arquivo grande demais (até 10 MB)." : "Envie uma foto (JPG, PNG, WebP) ou um PDF.");
    }
    const novo = uuid();
    await db.q(`INSERT INTO exame (id, paciente_id, categoria, titulo, data, arquivo_id, enviado_por) VALUES ($1,$2,$3,$4,$5,$6,'paciente')`, [novo, id, categoria, titulo, data, g.id]);
    await auditar(db, c, "enviou_exame", "exame", novo, id);
    return c.json({ id: novo });
  });

  app.get("/api/p/atividades", async (c) => {
    const id = pid(c);
    const s = c.req.query("semana");
    const semana = s && DIA.test(s) ? inicioSemana(s) : inicioSemana(hojeBr());
    const p = await paciente(db, id);
    return c.json({ ...(await atividadesSemana(db, id, semana)), hoje: hojeBr(), meta_aerobico_min: p?.meta_aerobico_min, historico: await aerobicoSemanas(db, id, 12), objetivos: p?.objetivos, plano: p?.plano });
  });

  app.post("/api/p/atividades/:id/feito", async (c) => {
    const b = await corpo(c, z.object({ dia: z.string().regex(DIA), feito: z.boolean(), minutos: z.number().int().min(1).max(600).optional() }));
    if (b.dia > hojeBr()) throw new ErroApi(422, "futuro", "Não dá para marcar um dia que ainda não chegou.");
    const a = await db.um(`SELECT id FROM atividade WHERE id = $1 AND paciente_id = $2`, [c.req.param("id"), pid(c)]);
    if (!a) throw naoEncontrado("Atividade");
    if (b.feito) await db.q(`INSERT INTO atividade_feita (atividade_id, dia, minutos) VALUES ($1,$2,$3) ON CONFLICT (atividade_id, dia) DO UPDATE SET minutos = EXCLUDED.minutos`, [c.req.param("id"), b.dia, b.minutos ?? null]);
    else await db.q(`DELETE FROM atividade_feita WHERE atividade_id = $1 AND dia = $2`, [c.req.param("id"), b.dia]);
    return c.json({ ok: true });
  });

  app.get("/api/p/consultas", async (c) => c.json(await consultas(db, pid(c))));
  app.post("/api/p/consultas/:id/confirmar", async (c) => {
    const r = await db.q(`UPDATE consulta SET status = 'confirmada' WHERE id = $1 AND paciente_id = $2 AND status = 'agendada' AND inicio > now() RETURNING id`, [c.req.param("id"), pid(c)]);
    if (!r.length) throw new ErroApi(409, "nao_pode", "Essa consulta não pode ser confirmada.");
    return c.json({ ok: true });
  });
  app.get("/api/p/consultas/:id/ics", async (c) => {
    const k = await db.um<{ id: string; inicio: Date; duracao_min: number; tipo: string }>(`SELECT id, inicio, duracao_min, tipo FROM consulta WHERE id = $1 AND paciente_id = $2`, [c.req.param("id"), pid(c)]);
    if (!k) throw naoEncontrado("Consulta");
    const cfg = await lerConfig(db);
    const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const fim = new Date(k.inicio.getTime() + k.duracao_min * 60e3);
    const ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Rangel Tech//CardioCuida//PT", "BEGIN:VEVENT",
      `UID:${k.id}@cardiocuida`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(k.inicio)}`, `DTEND:${f(fim)}`,
      `SUMMARY:Consulta - ${cfg.medica}`, `LOCATION:${(cfg.endereco || cfg.cidade).replace(/,/g, "\\,")}`,
      "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:Consulta em 2 horas", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR",
    ].join("\r\n");
    c.header("Content-Type", "text/calendar; charset=utf-8");
    c.header("Content-Disposition", 'attachment; filename="consulta.ics"');
    return c.body(ics);
  });

  app.get("/api/p/linha-do-tempo", async (c) => c.json(await linhaDoTempo(db, pid(c))));

  app.get("/api/p/notificacoes", async (c) => c.json(await db.q(`SELECT id, titulo, corpo, link, criado_em, lida_em FROM notificacao WHERE usuario_id = $1 ORDER BY criado_em DESC LIMIT 50`, [c.get("sessao").usuarioId])));
  app.post("/api/p/notificacoes/lidas", async (c) => {
    await db.q(`UPDATE notificacao SET lida_em = now() WHERE usuario_id = $1 AND lida_em IS NULL`, [c.get("sessao").usuarioId]);
    return c.json({ ok: true });
  });

  app.get("/api/p/perfil", async (c) => {
    const p = await paciente(db, pid(c));
    const cons = await db.q(`SELECT documento, versao, aceito_em, revogado_em FROM consentimento WHERE usuario_id = $1 ORDER BY aceito_em DESC`, [c.get("sessao").usuarioId]);
    return c.json({ paciente: p, consentimentos: cons, versao_termos: VERSAO_TERMOS });
  });

  app.patch("/api/p/perfil", async (c) => {
    const b = await corpo(c, z.object({ celular: z.string().trim().max(20).optional(), email: z.string().trim().email("E-mail inválido").max(200).optional().or(z.literal("")) }));
    await db.q(`UPDATE paciente SET celular = coalesce($2, celular), email = coalesce(nullif($3,''), email) WHERE id = $1`, [pid(c), b.celular ?? null, b.email ?? null]);
    return c.json({ ok: true });
  });

  app.post("/api/p/senha", async (c) => {
    const b = await corpo(c, z.object({ atual: z.string().max(200), nova: z.string().max(200) }));
    const u = await db.um<{ senha_hash: string }>(`SELECT senha_hash FROM usuario WHERE id = $1`, [c.get("sessao").usuarioId]);
    if (!(await conferirSenha(b.atual, u?.senha_hash))) throw new ErroApi(403, "senha_atual", "Senha atual não confere.");
    const prob = problemaSenha(b.nova);
    if (prob) throw new ErroApi(422, "senha_fraca", prob);
    await db.q(`UPDATE usuario SET senha_hash = $2 WHERE id = $1`, [c.get("sessao").usuarioId, await hashSenha(b.nova)]);
    return c.json({ ok: true });
  });

  app.post("/api/p/consentimentos/:doc", async (c) => {
    const doc = c.req.param("doc");
    if (doc !== "notificacoes") throw new ErroApi(422, "doc", "Os termos de uso e a política são necessários para usar o app. Para sair, use Excluir conta.");
    const b = await corpo(c, z.object({ aceito: z.boolean() }));
    const uid = c.get("sessao").usuarioId;
    if (b.aceito) await db.q(`INSERT INTO consentimento (id, usuario_id, documento, versao, ip) VALUES ($1,$2,'notificacoes',$3,$4)`, [uuid(), uid, VERSAO_TERMOS, ipDe(c)]);
    else await db.q(`UPDATE consentimento SET revogado_em = now() WHERE usuario_id = $1 AND documento = 'notificacoes' AND revogado_em IS NULL`, [uid]);
    return c.json({ ok: true });
  });

  /** Portabilidade (LGPD art. 18, V): tudo que o paciente tem no app, em JSON. */
  app.get("/api/p/exportar", async (c) => {
    const id = pid(c);
    const dump = {
      gerado_em: new Date().toISOString(),
      paciente: await paciente(db, id),
      registros: await serie(db, id, 3650),
      exames: await exames(db, id),
      documentos: await documentos(db, id),
      consultas: await consultas(db, id),
      atividades: await db.q(`SELECT a.titulo, a.tipo, f.dia, f.minutos FROM atividade_feita f JOIN atividade a ON a.id = f.atividade_id WHERE a.paciente_id = $1 ORDER BY f.dia`, [id]),
      consentimentos: await db.q(`SELECT documento, versao, aceito_em, revogado_em FROM consentimento WHERE usuario_id = $1`, [c.get("sessao").usuarioId]),
    };
    await auditar(db, c, "exportou_dados", "paciente", id, id);
    c.header("Content-Disposition", `attachment; filename="meus-dados-cardiocuida-${hojeBr()}.json"`);
    return c.json(dump);
  });

  /**
   * Excluir conta (exigência das lojas + LGPD). Apaga o acesso e o que o paciente lançou; os documentos emitidos pela
   * médica ficam no prontuário oficial dela (fora do app), como a lei manda guardar.
   */
  app.post("/api/p/excluir-conta", async (c) => {
    const b = await corpo(c, z.object({ senha: z.string().max(200), confirmacao: z.literal("EXCLUIR") }));
    const s = c.get("sessao");
    const u = await db.um<{ senha_hash: string }>(`SELECT senha_hash FROM usuario WHERE id = $1`, [s.usuarioId]);
    if (!(await conferirSenha(b.senha, u?.senha_hash))) throw new ErroApi(403, "senha", "Senha não confere.");
    const id = pid(c);
    const p = await paciente(db, id);
    await db.tx(async (t) => {
      await t.q(`DELETE FROM registro_pa WHERE paciente_id = $1`, [id]);
      await t.q(`DELETE FROM registro_medida WHERE paciente_id = $1`, [id]);
      await t.q(`DELETE FROM exame WHERE paciente_id = $1 AND enviado_por = 'paciente'`, [id]);
      await t.q(`DELETE FROM atividade_feita f USING atividade a WHERE a.id = f.atividade_id AND a.paciente_id = $1`, [id]);
      await t.q(`UPDATE paciente SET usuario_id = NULL, ativo = false, celular = NULL, email = NULL WHERE id = $1`, [id]);
      await t.q(`DELETE FROM usuario WHERE id = $1`, [s.usuarioId]);
      await t.q(`INSERT INTO exclusao (id, paciente_nome, apagado, retido) VALUES ($1,$2,$3,$4)`, [uuid(), p?.nome ?? "", "acesso, sessões, registros de pressão e medidas, exames enviados pelo paciente, atividades, notificações, consentimentos", "documentos emitidos pela médica e exames anexados pela equipe (prontuário, guarda legal de 20 anos)"]);
    });
    const equipe = await db.q<{ id: string }>(`SELECT id FROM usuario WHERE papel = 'medica' AND ativo`);
    for (const e of equipe) await notificar(db, e.id, "Paciente excluiu a conta do app", `${p?.nome ?? "Paciente"} excluiu a conta. Os documentos emitidos continuam no prontuário.`, null);
    return c.json({ ok: true });
  });
}
