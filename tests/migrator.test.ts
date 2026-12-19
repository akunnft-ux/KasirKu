import { describe, expect, it } from 'vitest';
import { SqlJsDriver } from '../src/core/db/sqljs-driver';
import { getCurrentVersion, migrate, migrateTo, validateMigrations } from '../src/core/db/migrator';
import type { Migration } from '../src/core/db/migrator';
import { migrations as appMigrations } from '../src/core/db/migrations';

async function freshDb() {
  const db = new SqlJsDriver();
  await db.open();
  return db;
}

describe('validateMigrations', () => {
  it('accepts ordered migrations', () => {
    const ms: Migration[] = [
      { version: 1, name: 'a', up: async () => {} },
      { version: 2, name: 'b', up: async () => {} },
    ];
    expect(validateMigrations(ms).map((m) => m.version)).toEqual([1, 2]);
  });

  it('rejects gaps', () => {
    const ms: Migration[] = [
      { version: 1, name: 'a', up: async () => {} },
      { version: 3, name: 'c', up: async () => {} },
    ];
    expect(() => validateMigrations(ms)).toThrow(/bolong/);
  });

  it('rejects duplicates', () => {
    const ms: Migration[] = [
      { version: 1, name: 'a', up: async () => {} },
      { version: 1, name: 'a2', up: async () => {} },
    ];
    expect(() => validateMigrations(ms)).toThrow(/ganda/);
  });
});

describe('migrate', () => {
  it('applies migrations in order and tracks version', async () => {
    const db = await freshDb();
    const calls: number[] = [];
    const ms: Migration[] = [
      { version: 1, name: 'one', up: async (tx) => { calls.push(1); await tx.run('CREATE TABLE t1(id TEXT PRIMARY KEY)'); } },
      { version: 2, name: 'two', up: async (tx) => { calls.push(2); await tx.run('CREATE TABLE t2(id TEXT PRIMARY KEY)'); } },
    ];
    const res = await migrate(db, ms);
    expect(res.applied).toEqual([1, 2]);
    expect(res.currentVersion).toBe(2);
    expect(calls).toEqual([1, 2]);
    expect(await getCurrentVersion(db)).toBe(2);
    await db.close();
  });

  it('is idempotent (no-op when up to date)', async () => {
    const db = await freshDb();
    const ms: Migration[] = [{ version: 1, name: 'one', up: async (tx) => { await tx.run('CREATE TABLE t1(id TEXT PRIMARY KEY)'); } }];
    await migrate(db, ms);
    const res2 = await migrate(db, ms);
    expect(res2.applied).toEqual([]);
    expect(res2.currentVersion).toBe(1);
    await db.close();
  });

  it('rejects DB newer than app knows', async () => {
    const db = await freshDb();
    const ms1: Migration[] = [
      { version: 1, name: 'one', up: async (tx) => { await tx.run('CREATE TABLE t1(id TEXT PRIMARY KEY)'); } },
      { version: 2, name: 'two', up: async (tx) => { await tx.run('CREATE TABLE t2(id TEXT PRIMARY KEY)'); } },
    ];
    await migrate(db, ms1);
    // app only knows v1
    await expect(migrate(db, [ms1[0]])).rejects.toThrow(/lebih baru/);
    await db.close();
  });

  it('migrateTo stops at target version', async () => {
    const db = await freshDb();
    const ms: Migration[] = [
      { version: 1, name: 'one', up: async (tx) => { await tx.run('CREATE TABLE t1(id TEXT PRIMARY KEY)'); } },
      { version: 2, name: 'two', up: async (tx) => { await tx.run('CREATE TABLE t2(id TEXT PRIMARY KEY)'); } },
    ];
    const res = await migrateTo(db, ms, 1);
    expect(res.currentVersion).toBe(1);
    expect(res.applied).toEqual([1]);
    await db.close();
  });
});

describe('app migration 001', () => {
  it('creates core tables', async () => {
    const db = await freshDb();
    const res = await migrate(db, appMigrations);
    expect(res.currentVersion).toBe(1);
    const tables = await db.query<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );
    const names = tables.map((t) => t.name);
    expect(names).toContain('products');
    expect(names).toContain('product_photos');
    expect(names).toContain('sales');
    expect(names).toContain('sale_items');
    expect(names).toContain('payments');
    expect(names).toContain('stock_movements');
    expect(names).toContain('categories');
    expect(names).toContain('users');
    expect(names).toContain('settings');
    expect(names).toContain('counters');
    expect(names).toContain('schema_migrations');
    await db.close();
  });
});
