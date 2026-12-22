import { DATABASE_URL } from './config';
import { openPostgres } from './db-postgres';
import { openSqlite } from './db-sqlite';

type Param = string | number | null | Buffer;

/** Consultas com `?` no lugar dos valores, iguais nos dois bancos. */
export interface Queryable {
  all<T>(sql: string, params?: Param[]): Promise<T[]>;
  get<T>(sql: string, params?: Param[]): Promise<T | undefined>;
  /** Devolve quantas linhas mudaram. */
  run(sql: string, params?: Param[]): Promise<number>;
}

export interface Database extends Queryable {
  kind: 'sqlite' | 'postgres';
  /** Abre o banco e cria as tabelas que faltarem. As consultas já esperam por isto. */
  ready(): Promise<void>;
  /** Transação. Dentro dela, use só o `q` recebido. */
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
}

/** Com DATABASE_URL (site): Postgres. Sem ela (seu PC e o UCOP.exe): SQLite em DATA_DIR. */
export const db: Database = DATABASE_URL ? openPostgres(DATABASE_URL) : openSqlite();

/** Acrescente ao SELECT dentro de uma transação para ninguém mudar a linha até o fim dela. */
export const FOR_UPDATE = db.kind === 'postgres' ? ' FOR UPDATE' : '';
