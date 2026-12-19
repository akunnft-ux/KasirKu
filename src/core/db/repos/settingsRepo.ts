import type { SqlExecutor } from '../driver';
import { nowMs } from '../../utils/date';

export class SettingsRepo {
  constructor(private readonly db: SqlExecutor) {}

  async get(key: string): Promise<string | null> {
    const rows = await this.db.query<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
    return rows[0]?.value ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    await this.db.run(
      `INSERT INTO settings(key, value, updated_at) VALUES(?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [key, value, nowMs()],
    );
  }

  async getMany(keys: string[]): Promise<Record<string, string>> {
    if (keys.length === 0) return {};
    const placeholders = keys.map(() => '?').join(',');
    const rows = await this.db.query<{ key: string; value: string }>(
      `SELECT key, value FROM settings WHERE key IN (${placeholders})`,
      keys,
    );
    const out: Record<string, string> = {};
    for (const r of rows) out[r.key] = r.value;
    return out;
  }
}
