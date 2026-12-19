import type { SqlExecutor } from '../driver';
import { generateId } from '../../utils/id';
import { nowMs } from '../../utils/date';

export type UserRow = {
  id: string;
  name: string;
  role: string;
  pin_hash: string | null;
  pin_salt: string | null;
  is_active: number;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
};

export class UsersRepo {
  constructor(private readonly db: SqlExecutor) {}

  async countActive(): Promise<number> {
    const rows = await this.db.query<{ c: number }>(
      'SELECT COUNT(*) as c FROM users WHERE deleted_at IS NULL AND is_active = 1',
    );
    return Number(rows[0]?.c ?? 0);
  }

  async getFirstOwner(): Promise<UserRow | null> {
    const rows = await this.db.query<UserRow>(
      "SELECT * FROM users WHERE role = 'owner' AND deleted_at IS NULL ORDER BY created_at LIMIT 1",
    );
    return rows[0] ?? null;
  }

  async createOwner(name: string, pinHash: string | null, pinSalt: string | null): Promise<UserRow> {
    const t = nowMs();
    const row: UserRow = {
      id: generateId(),
      name,
      role: 'owner',
      pin_hash: pinHash,
      pin_salt: pinSalt,
      is_active: 1,
      created_at: t,
      updated_at: t,
      deleted_at: null,
    };
    await this.db.run(
      `INSERT INTO users(id,name,role,pin_hash,pin_salt,is_active,created_at,updated_at,deleted_at)
       VALUES(?,?,?,?,?,?,?,?,?)`,
      [row.id, row.name, row.role, row.pin_hash, row.pin_salt, row.is_active, row.created_at, row.updated_at, row.deleted_at],
    );
    return row;
  }
}
