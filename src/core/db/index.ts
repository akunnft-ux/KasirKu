import { Capacitor } from '@capacitor/core';
import type { DbDriver } from './driver';
import { SqliteNativeDriver } from './sqlite-native';
import { SqlJsDriver } from './sqljs-driver';
import { migrate } from './migrator';
import { migrations } from './migrations';
import { ensureBootstrap } from '../bootstrap';

export type { DbDriver, SqlExecutor, SqlValue } from './driver';
export { migrate, migrateTo, getCurrentVersion, validateMigrations } from './migrator';
export type { Migration, MigrationResult } from './migrator';
export { migrations } from './migrations';

let driver: DbDriver | null = null;
let opening: Promise<DbDriver> | null = null;
let ownerId: string | null = null;

export function getDb(): DbDriver {
  if (!driver) throw new Error('DB belum diinisialisasi. Panggil openDb() dulu.');
  return driver;
}

export function getOwnerId(): string {
  if (!ownerId) throw new Error('Owner belum diinisialisasi');
  return ownerId;
}

export async function openDb(): Promise<DbDriver> {
  if (driver) return driver;
  if (opening) return opening;
  opening = (async () => {
    const d: DbDriver = Capacitor.isNativePlatform() ? new SqliteNativeDriver('kasirku') : new SqlJsDriver();
    await d.open();
    await migrate(d, migrations);
    const boot = await ensureBootstrap(d);
    ownerId = boot.ownerId;
    driver = d;
    return d;
  })();
  try {
    return await opening;
  } finally {
    opening = null;
  }
}

export async function closeDb(): Promise<void> {
  if (!driver) return;
  await driver.close();
  driver = null;
}
