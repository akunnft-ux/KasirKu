export type SqlValue = string | number | null;

export interface SqlExecutor {
  query<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): Promise<T[]>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
}

export interface DbDriver extends SqlExecutor {
  open(): Promise<void>;
  close(): Promise<void>;
  /** Eksklusif, serial. Commit jika fn selesai, rollback otomatis jika throw. */
  transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T>;
}
