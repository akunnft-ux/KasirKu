import type { DbDriver, SqlExecutor } from './driver';
import { nowMs } from '../utils/date';

export interface Migration {
  version: number;
  name: string;
  up: (tx: SqlExecutor) => Promise<void>;
}

export type MigrationResult = {
  applied: number[];
  currentVersion: number;
};

export class MigrationError extends Error {
  constructor(
    message: string,
    public readonly version?: number,
  ) {
    super(message);
    this.name = 'MigrationError';
  }
}

export async function ensureMigrationsTable(db: SqlExecutor): Promise<void> {
  await db.run(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at INTEGER NOT NULL
  );`);
}

export async function getCurrentVersion(db: SqlExecutor): Promise<number> {
  await ensureMigrationsTable(db);
  const rows = await db.query<{ v: number | null }>(
    'SELECT MAX(version) as v FROM schema_migrations',
  );
  return Number(rows[0]?.v ?? 0);
}

export function validateMigrations(migrations: Migration[]): Migration[] {
  const sorted = [...migrations].sort((a, b) => a.version - b.version);
  const seen = new Set<number>();
  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i];
    if (!Number.isInteger(m.version) || m.version <= 0) {
      throw new MigrationError(`Versi migrasi tidak valid: ${m.version}`);
    }
    if (seen.has(m.version)) {
      throw new MigrationError(`Versi migrasi ganda: ${m.version}`);
    }
    seen.add(m.version);
    const expected = i + 1;
    if (m.version !== expected) {
      throw new MigrationError(`Nomor migrasi bolong: diharapkan ${expected}, dapat ${m.version}`);
    }
  }
  return sorted;
}

export async function migrate(
  db: DbDriver,
  migrations: Migration[],
  targetVersion?: number,
): Promise<MigrationResult> {
  const sorted = validateMigrations(migrations);
  const maxKnown = sorted.length === 0 ? 0 : sorted[sorted.length - 1].version;
  const target = targetVersion ?? maxKnown;
  if (target > maxKnown) {
    throw new MigrationError(`Target migrasi ${target} tidak dikenal (maks ${maxKnown})`);
  }

  const current = await getCurrentVersion(db);
  if (current > maxKnown) {
    throw new MigrationError(
      `Skema DB (v${current}) lebih baru dari aplikasi (v${maxKnown}). Update aplikasi.`,
      current,
    );
  }
  if (current > target) {
    // Downgrade skema tidak didukung otomatis.
    throw new MigrationError(
      `Downgrade skema dari v${current} ke v${target} tidak didukung.`,
      current,
    );
  }

  const pending = sorted.filter((m) => m.version > current && m.version <= target);
  const applied: number[] = [];
  for (const m of pending) {
    await db.transaction(async (tx) => {
      await ensureMigrationsTable(tx);
      await m.up(tx);
      await tx.run('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)', [
        m.version,
        m.name,
        nowMs(),
      ]);
    });
    applied.push(m.version);
  }

  return { applied, currentVersion: await getCurrentVersion(db) };
}

export async function migrateTo(
  db: DbDriver,
  migrations: Migration[],
  version: number,
): Promise<MigrationResult> {
  return migrate(db, migrations, version);
}
