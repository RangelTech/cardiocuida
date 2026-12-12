/**
 * Arquivos (PDF e fotos de exame/receita). Guardados cifrados em disco (AES-256-GCM): quem pegar o disco não lê.
 * O sha256 é do arquivo ORIGINAL: a receita assinada sai byte a byte igual ao que a médica enviou.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Db } from "./db.ts";
import { sha256, uuid } from "./seguranca.ts";

export const TIPOS_OK: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export const MAX_BYTES = 10 * 1024 * 1024;

export interface Armazem {
  dir: string;
  chave: Buffer;
}

export function abrirArmazem(dadosDir: string): Armazem {
  const dir = join(dadosDir, "arquivos");
  mkdirSync(dir, { recursive: true });
  let hex = process.env.CARDIO_CHAVE_ARQUIVOS;
  if (!hex) {
    // Desenvolvimento: chave local gerada uma vez. Produção: vem do Infisical.
    const f = join(dadosDir, "chave-dev.hex");
    if (!existsSync(f)) writeFileSync(f, randomBytes(32).toString("hex"));
    hex = readFileSync(f, "utf8").trim();
  }
  const chave = Buffer.from(hex, "hex");
  if (chave.length !== 32) throw new Error("CARDIO_CHAVE_ARQUIVOS precisa ter 64 caracteres hex (32 bytes).");
  return { dir, chave };
}

/** Confere o tipo real pelos primeiros bytes (não confia no que o navegador diz). */
export function tipoReal(b: Buffer): string | null {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

export async function guardarArquivo(db: Db, a: Armazem, nome: string, dados: Buffer): Promise<{ id: string; mime: string; sha256: string }> {
  const mime = tipoReal(dados);
  if (!mime) throw new Error("tipo");
  if (dados.length > MAX_BYTES) throw new Error("tamanho");
  const id = uuid();
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", a.chave, iv);
  const cifrado = Buffer.concat([c.update(dados), c.final()]);
  writeFileSync(join(a.dir, id), Buffer.concat([iv, c.getAuthTag(), cifrado]));
  const hash = sha256(dados);
  const limpo = nome.replace(/[^\p{L}\p{N} ._()-]/gu, "_").slice(0, 120) || `arquivo.${TIPOS_OK[mime]}`;
  await db.q(`INSERT INTO arquivo (id, nome, mime, tamanho, sha256) VALUES ($1,$2,$3,$4,$5)`, [id, limpo, mime, dados.length, hash]);
  return { id, mime, sha256: hash };
}

export async function lerArquivo(db: Db, a: Armazem, id: string): Promise<{ nome: string; mime: string; dados: Buffer } | null> {
  const r = await db.um<{ nome: string; mime: string; sha256: string }>(`SELECT nome, mime, sha256 FROM arquivo WHERE id = $1`, [id]);
  if (!r) return null;
  const bruto = readFileSync(join(a.dir, id));
  const d = createDecipheriv("aes-256-gcm", a.chave, bruto.subarray(0, 12));
  d.setAuthTag(bruto.subarray(12, 28));
  const dados = Buffer.concat([d.update(bruto.subarray(28)), d.final()]);
  if (sha256(dados) !== r.sha256) throw new Error("Arquivo corrompido.");
  return { nome: r.nome, mime: r.mime, dados };
}
