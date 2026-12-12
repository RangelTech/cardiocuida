/**
 * Acesso ao banco. Produção: Postgres da VPS (DATABASE_URL). Desenvolvimento e testes: PGlite (Postgres embutido),
 * em disco (CARDIO_DADOS/pg) ou em memória. A API do resto do código é a mesma: q(), um(), exec(), tx().
 */
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";

export interface Db {
  q<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  um<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  exec(sql: string): Promise<void>;
  tx<R>(fn: (db: Db) => Promise<R>): Promise<R>;
  fechar(): Promise<void>;
}

// numeric e bigint chegam como número (valores clínicos pequenos, contagens).
pg.types.setTypeParser(1700, (v) => Number(v));
pg.types.setTypeParser(20, (v) => Number(v));
// date fica como texto AAAA-MM-DD (sem fuso).
pg.types.setTypeParser(1082, (v) => v);

function deCliente(run: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }>, execRaw: (sql: string) => Promise<unknown>, tx: Db["tx"], fechar: () => Promise<void>): Db {
  const db: Db = {
    async q(sql, params) { return (await run(sql, params)).rows as never; },
    async um(sql, params) { return (await run(sql, params)).rows[0] as never; },
    async exec(sql) { await execRaw(sql); },
    tx,
    fechar,
  };
  return db;
}

export async function abrirPostgres(url: string): Promise<Db> {
  const pool = new pg.Pool({ connectionString: url, max: 8 });
  const tx: Db["tx"] = async (fn) => {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      const inner = deCliente((s, p) => c.query(s, p as unknown[]), (s) => c.query(s), async (f) => f(inner), async () => {});
      const r = await fn(inner);
      await c.query("COMMIT");
      return r;
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    } finally {
      c.release();
    }
  };
  return deCliente((s, p) => pool.query(s, p as unknown[]), (s) => pool.query(s), tx, () => pool.end());
}

const numerico = (v: string) => Number(v);
const PARSERS = { 1700: numerico, 20: numerico, 1082: (v: string) => v };

export async function abrirPglite(dir?: string): Promise<Db> {
  const lite = await PGlite.create(dir ? { dataDir: dir } : {});
  const run = (s: string, p?: unknown[]) => lite.query(s, p as unknown[], { parsers: PARSERS }) as Promise<{ rows: unknown[] }>;
  let fila: Promise<unknown> = Promise.resolve();
  const tx: Db["tx"] = (fn) => {
    // PGlite tem uma conexão só: serializa as transações.
    const p = fila.then(() =>
      lite.transaction(async (t) => {
        const inner = deCliente((s, pp) => t.query(s, pp as unknown[], { parsers: PARSERS }) as Promise<{ rows: unknown[] }>, (s) => t.exec(s), async (f) => f(inner), async () => {});
        return fn(inner);
      }),
    );
    fila = p.catch(() => {});
    return p as never;
  };
  return deCliente(run, (s) => lite.exec(s), tx, () => lite.close());
}

export async function abrirBanco(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) return abrirPostgres(url);
  const dir = process.env.CARDIO_DADOS ? `${process.env.CARDIO_DADOS}/pg` : undefined;
  return abrirPglite(dir);
}
