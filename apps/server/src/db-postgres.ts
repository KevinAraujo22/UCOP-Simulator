import pg from 'pg';
import { ON_VERCEL } from './config';
import type { Database, Queryable } from './db';
import { ADDED_COLUMNS, POSTGRES_ONLY, SCHEMA } from './schema';

/** `?` → `$1`, `$2`… */
const numbered = (sql: string) => {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
};

const queryable = (run: (sql: string, params: unknown[]) => Promise<pg.QueryResult>): Queryable => ({
  all: async <T>(sql: string, params: unknown[] = []) => (await run(numbered(sql), params)).rows as T[],
  get: async <T>(sql: string, params: unknown[] = []) => (await run(numbered(sql), params)).rows[0] as T | undefined,
  run: async (sql, params = []) => (await run(numbered(sql), params)).rowCount ?? 0,
});

/** Cria o que faltar. A trava evita que dois servidores ligando juntos criem a mesma tabela. */
async function migrate(pool: pg.Pool): Promise<void> {
  const columns = ADDED_COLUMNS.map(([table, , ddl]) => `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${ddl};`);
  await pool.query(`BEGIN; SELECT pg_advisory_xact_lock(727001); ${SCHEMA} ${columns.join('\n')} ${POSTGRES_ONLY} COMMIT;`);
}

export function openPostgres(url: string): Database {
  const pool = new pg.Pool({ connectionString: url, max: 4, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 15_000 });
  // Conexão ociosa derrubada pelo banco (o Neon dorme sem uso): o pool abre outra.
  pool.on('error', (err) => console.warn('[ucop] conexão ociosa com o banco encerrada:', err.message));

  let ready: Promise<void> | null = null;
  const prepare = () => {
    ready ??= (async () => {
      if (ON_VERCEL) {
        // Fecha as conexões ociosas antes de a Vercel pausar o servidor.
        const { attachDatabasePool } = await import('@vercel/functions');
        attachDatabasePool(pool);
      }
      await migrate(pool);
    })().catch((err: unknown) => {
      ready = null; // tenta de novo na próxima consulta
      throw err;
    });
    return ready;
  };

  return {
    kind: 'postgres',
    ready: prepare,
    ...queryable(async (sql, params) => {
      await prepare();
      return pool.query(sql, params);
    }),
    async tx(fn) {
      await prepare();
      const client = await pool.connect();
      let broken: Error | undefined;
      try {
        await client.query('BEGIN');
        const value = await fn(queryable((sql, params) => client.query(sql, params)));
        await client.query('COMMIT');
        return value;
      } catch (err) {
        await client.query('ROLLBACK').catch((e: Error) => {
          broken = e;
        });
        throw err;
      } finally {
        client.release(broken);
      }
    },
  };
}
