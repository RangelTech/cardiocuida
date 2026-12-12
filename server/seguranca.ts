/** Senhas (scrypt), tokens e regras de senha. */
import { createHash, randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (s: string, salt: Buffer, len: number, opt: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;
const PARAM = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashSenha(senha: string): Promise<string> {
  const salt = randomBytes(16);
  const h = await scrypt(senha, salt, 32, PARAM);
  return `scrypt$${salt.toString("base64")}$${h.toString("base64")}`;
}

export async function conferirSenha(senha: string, guardado: string | null | undefined): Promise<boolean> {
  if (!guardado) return false;
  const [alg, salt, hash] = guardado.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const esperado = Buffer.from(hash, "base64");
  const h = await scrypt(senha, Buffer.from(salt, "base64"), esperado.length, PARAM);
  return timingSafeEqual(h, esperado);
}

/** Senha nova: 8+ caracteres, com letra e número. Devolve a mensagem de erro ou null. */
export function problemaSenha(s: string): string | null {
  if (s.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (!/[A-Za-zÀ-ú]/.test(s) || !/\d/.test(s)) return "Use letras e números na senha.";
  if (s.length > 200) return "Senha longa demais.";
  return null;
}

export const token = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (t: string | Buffer) => createHash("sha256").update(t).digest("hex");
export const uuid = () => randomUUID();

/** Login canônico: e-mail minúsculo ou celular só com dígitos e DDI 55. */
export function loginCanonico(x: string): string {
  const t = x.trim();
  if (t.includes("@")) return t.toLowerCase();
  let d = t.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return d;
}
