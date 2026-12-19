import type { SqlExecutor } from '../driver';

export class CountersRepo {
  constructor(private readonly db: SqlExecutor) {}

  async next(key: string): Promise<number> {
    const rows = await this.db.query<{ value: number }>('SELECT value FROM counters WHERE key = ?', [key]);
    const current = rows[0]?.value ?? 0;
    const next = current + 1;
    if (rows.length === 0) {
      await this.db.run('INSERT INTO counters(key, value) VALUES(?, ?)', [key, next]);
    } else {
      await this.db.run('UPDATE counters SET value = ? WHERE key = ?', [next, key]);
    }
    return next;
  }
}
