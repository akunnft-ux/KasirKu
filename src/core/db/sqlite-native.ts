import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import type { SQLiteDBConnection } from '@capacitor-community/sqlite';
import type { DbDriver, SqlExecutor, SqlValue } from './driver';

export class SqliteNativeDriver implements DbDriver {
  private sqlite = new SQLiteConnection(CapacitorSQLite);
  private conn: SQLiteDBConnection | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly dbName = 'kasirku') {}

  private get db(): SQLiteDBConnection {
    if (!this.conn) throw new Error('DB belum dibuka');
    return this.conn;
  }

  async open(): Promise<void> {
    if (this.conn) return;
    const conn = await this.sqlite.createConnection(this.dbName, false, 'no-encryption', 1, false);
    await conn.open();
    await conn.execute('PRAGMA foreign_keys = ON;');
    this.conn = conn;
  }

  async close(): Promise<void> {
    if (!this.conn) return;
    try {
      await this.conn.close();
    } finally {
      try {
        await this.sqlite.closeConnection(this.dbName, false);
      } catch {
        /* ignore */
      }
      this.conn = null;
    }
  }

  async query<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): Promise<T[]> {
    return this.enqueue(async () => {
      const res = await this.db.query(sql, params);
      return (res.values ?? []) as T[];
    });
  }

  async run(sql: string, params: SqlValue[] = []): Promise<{ changes: number }> {
    return this.enqueue(async () => {
      const res = await this.db.run(sql, params, false);
      return { changes: res.changes?.changes ?? 0 };
    });
  }

  async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
    return this.enqueue(async () => {
      const db = this.db;
      await this.rollbackIfActive(db);
      await db.beginTransaction();
      const active = await db.isTransactionActive();
      if (!active.result) throw new Error('Transaksi gagal dimulai');
      const tx: SqlExecutor = {
        query: async <R = Record<string, unknown>>(sql: string, params: SqlValue[] = []) => {
          const res = await db.query(sql, params);
          return (res.values ?? []) as R[];
        },
        run: async (sql: string, params: SqlValue[] = []) => {
          const res = await db.run(sql, params, false);
          return { changes: res.changes?.changes ?? 0 };
        },
      };
      try {
        const result = await fn(tx);
        await db.commitTransaction();
        return result;
      } catch (err) {
        try {
          await this.rollbackIfActive(db);
        } catch {
          /* ignore rollback error */
        }
        throw err;
      }
    });
  }

  private async rollbackIfActive(db: SQLiteDBConnection): Promise<void> {
    try {
      const active = await db.isTransactionActive();
      if (active.result) await db.rollbackTransaction();
    } catch {
      /* no active tx */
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
