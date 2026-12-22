import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type BetterSqlite3 from 'better-sqlite3';
import { APP_DIR, DATA_DIR, PACKAGED, UPLOADS_DIR } from './config';
import type { Database, Queryable } from './db';
import { ADDED_COLUMNS, SCHEMA } from './schema';

/**
 * Dentro do UCOP.exe o `require` só enxerga módulos internos do Node; o módulo nativo do
 * SQLite (better_sqlite3.node, ao lado do exe) é carregado com um require criado a
 * partir do próprio executável e entregue pronto ao better-sqlite3.
 */
function nativeBinding(): object | undefined {
  if (!PACKAGED) return undefined;
  const load = createRequire(process.execPath);
  return load(path.join(APP_DIR, 'better_sqlite3.node')) as object;
}

async function open(): Promise<BetterSqlite3.Database> {
  // Carregado sob demanda: no site (Postgres) o módulo nativo nem é necessário.
  const { default: Sqlite } = await import('better-sqlite3');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  // Os tipos só declaram `string`, mas a biblioteca também aceita o módulo já carregado
  // (lib/database.js do better-sqlite3 11).
  const raw = new Sqlite(path.join(DATA_DIR, 'ucop.sqlite'), {
    nativeBinding: nativeBinding() as unknown as string | undefined,
  });
  raw.pragma('journal_mode = WAL');
  raw.pragma('foreign_keys = ON');
  raw.exec(SCHEMA);
  for (const [table, column, ddl] of ADDED_COLUMNS) {
    const cols = raw.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === column)) raw.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
  return raw;
}

export function openSqlite(): Database {
  const ready = open();
  // O erro aparece para quem consultar; sem isto o Node derrubaria o processo antes.
  ready.catch(() => {});

  const direct: Queryable = {
    async all<T>(sql: string, params: unknown[] = []) {
      return (await ready).prepare(sql).all(...params) as T[];
    },
    async get<T>(sql: string, params: unknown[] = []) {
      return (await ready).prepare(sql).get(...params) as T | undefined;
    },
    async run(sql, params = []) {
      return (await ready).prepare(sql).run(...params).changes;
    },
  };

  // Há uma conexão só: enquanto uma transação está aberta, o resto espera a vez.
  let turn: Promise<unknown> = Promise.resolve();
  const alone = async <T>(fn: (raw: BetterSqlite3.Database) => T): Promise<T> => {
    const raw = await ready;
    // Outra transação pode entrar na fila durante a espera.
    for (let seen; seen !== turn; ) {
      seen = turn;
      await seen.catch(() => {});
    }
    return fn(raw);
  };

  return {
    kind: 'sqlite',
    ready: async () => void (await ready),
    all: <T>(sql: string, params: unknown[] = []) => alone((raw) => raw.prepare(sql).all(...params) as T[]),
    get: <T>(sql: string, params: unknown[] = []) => alone((raw) => raw.prepare(sql).get(...params) as T | undefined),
    run: (sql, params = []) => alone((raw) => raw.prepare(sql).run(...params).changes),
    tx(fn) {
      const previous = turn;
      const result = (async () => {
        await previous.catch(() => {});
        const raw = await ready;
        raw.exec('BEGIN IMMEDIATE');
        try {
          const value = await fn(direct);
          raw.exec('COMMIT');
          return value;
        } catch (err) {
          raw.exec('ROLLBACK');
          throw err;
        }
      })();
      turn = result;
      return result;
    },
  };
}
