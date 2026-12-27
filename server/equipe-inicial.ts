/**
 * Acessos iniciais da equipe em produção (sem dados de demonstração). Na partida, se existir
 * `<CARDIO_DADOS>/equipe-inicial.json` com [{ nome, login, papel, senha }], cria quem ainda não existe e apaga o
 * arquivo (a senha não fica em disco). O PGlite só aceita um processo por vez, por isso não é um comando à parte.
 */
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { Db } from "./db.ts";
import { hashSenha, loginCanonico, problemaSenha, uuid } from "./seguranca.ts";

const Acesso = z.object({
  nome: z.string().trim().min(3).max(120),
  login: z.string().trim().email(),
  papel: z.enum(["medica", "secretaria", "equipe"]),
  senha: z.string().min(8).max(200),
});

export async function criarEquipeInicial(db: Db, dados: string): Promise<void> {
  const arq = join(dados, "equipe-inicial.json");
  if (!existsSync(arq)) return;
  try {
    const lista = z.array(Acesso).parse(JSON.parse(readFileSync(arq, "utf8")));
    for (const a of lista) {
      const prob = problemaSenha(a.senha);
      if (prob) throw new Error(`senha de ${a.login}: ${prob}`);
      const login = loginCanonico(a.login);
      const existe = await db.um<{ id: string }>(`SELECT id FROM usuario WHERE login = $1`, [login]);
      if (existe) { console.log(`[equipe-inicial] ${login} já existe`); continue; }
      await db.q(`INSERT INTO usuario (id, nome, login, papel, senha_hash) VALUES ($1,$2,$3,$4,$5)`, [uuid(), a.nome, login, a.papel, await hashSenha(a.senha)]);
      console.log(`[equipe-inicial] criado ${login} (${a.papel})`);
    }
  } catch (e) {
    console.error(`[equipe-inicial] arquivo recusado: ${(e as Error).message}`);
  } finally {
    rmSync(arq, { force: true });
  }
}
