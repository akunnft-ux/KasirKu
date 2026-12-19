import initSqlJs from 'sql.js';
import type { BindParams, Database, SqlJsStatic } from 'sql.js';
import type { DbDriver, SqlExecutor, SqlValue } from './driver';

let sqlPromise: Promise<SqlJsStatic> | null = null;

async function getSql(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({
      locateFile: (file: string) => {
        const cwd = (globalThis as unknown as { process?: { cwd?: () => string } }).process?.cwd?.();
        if (cwd) return `${cwd}/node_modules/sql.js/dist/${file}`;
        return `/node_modules/sql.js/dist/${file}`;
      },
    });
  }
  return sqlPromise;
}

export class SqlJsDriver implements DbDriver {
  private db: Database | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  async open(): Promise<void> {
    if (this.db) return;
    const SQL = await getSql();
    this.db = new SQL.Database();
    this.db.run('PRAGMA foreign_keys = ON;');
  }

  async close(): Promise<void> {
    if (!this.db) return;
    this.db.close();
    this.db = null;
  }

  async query<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): Promise<T[]> {
    return this.enqueue(async () => this.querySync<T>(sql, params));
  }

  async run(sql: string, params: SqlValue[] = []): Promise<{ changes: number }> {
    return this.enqueue(async () => {
      const db = this.getDb();
      db.run(sql, params as BindParams);
      const changes = this.querySync<{ c: number }>('SELECT changes() as c')[0]?.c ?? 0;
      return { changes: Number(changes) };
    });
  }

  async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
    return this.enqueue(async () => {
      const db = this.getDb();
      db.run('BEGIN TRANSACTION;');
      const tx: SqlExecutor = {
        query: async <R = Record<string, unknown>>(sql: string, params: SqlValue[] = []) =>
          this.querySync<R>(sql, params),
        run: async (sql: string, params: SqlValue[] = []) => {
          db.run(sql, params as BindParams);
          const changes = this.querySync<{ c: number }>('SELECT changes() as c')[0]?.c ?? 0;
          return { changes: Number(changes) };
        },
      };
      try {
        const result = await fn(tx);
        db.run('COMMIT;');
        return result;
      } catch (err) {
        try {
          db.run('ROLLBACK;');
        } catch {
          /* ignore */
        }
        throw err;
      }
    });
  }

  /** Expose raw db for tests (e.g. snapshot). */
  getRaw(): Database {
    return this.getDb();
  }

  private getDb(): Database {
    if (!this.db) throw new Error('DB belum dibuka');
    return this.db;
  }

  private querySync<T>(sql: string, params: SqlValue[] = []): T[] {
    const db = this.getDb();
    const stmt = db.prepare(sql);
    try {
      if (params.length > 0) stmt.bind(params as BindParams);
      const rows: T[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T);
      }
      return rows;
    } finally {
      stmt.free();
    }
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }
}
