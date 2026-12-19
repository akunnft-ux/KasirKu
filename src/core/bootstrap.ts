import type { DbDriver } from '@/core/db';
import { UsersRepo } from '@/core/db/repos/usersRepo';
import { SettingsRepo } from '@/core/db/repos/settingsRepo';
import { DEFAULTS } from '@/core/config';

export async function ensureBootstrap(db: DbDriver): Promise<{ ownerId: string }> {
  const users = new UsersRepo(db);
  const settings = new SettingsRepo(db);
  let owner = await users.getFirstOwner();
  if (!owner) {
    owner = await users.createOwner('Pemilik', null, null);
  }
  const existingPrefix = await settings.get('receipt_prefix');
  if (!existingPrefix) await settings.set('receipt_prefix', DEFAULTS.RECEIPT_PREFIX);
  const rounding = await settings.get('cash_rounding');
  if (rounding === null) await settings.set('cash_rounding', String(DEFAULTS.CASH_ROUNDING));
  return { ownerId: owner.id };
}
