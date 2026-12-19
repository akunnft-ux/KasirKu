import type { SqlExecutor } from '../driver';
import { generateId } from '../../utils/id';
import { nowMs } from '../../utils/date';

export type Category = {
  id: string;
  name: string;
  sort_order: number;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
};

export class CategoriesRepo {
  constructor(private readonly db: SqlExecutor) {}

  async list(): Promise<Category[]> {
    return this.db.query<Category>(
      'SELECT * FROM categories WHERE deleted_at IS NULL ORDER BY sort_order, name COLLATE NOCASE',
    );
  }

  async create(name: string, sortOrder = 0): Promise<Category> {
    const t = nowMs();
    const row: Category = { id: generateId(), name, sort_order: sortOrder, created_at: t, updated_at: t, deleted_at: null };
    await this.db.run(
      `INSERT INTO categories(id,name,sort_order,created_at,updated_at,deleted_at) VALUES(?,?,?,?,?,?)`,
      [row.id, row.name, row.sort_order, row.created_at, row.updated_at, row.deleted_at],
    );
    return row;
  }

  async rename(id: string, name: string): Promise<void> {
    await this.db.run('UPDATE categories SET name=?, updated_at=? WHERE id=? AND deleted_at IS NULL', [name, nowMs(), id]);
  }

  async softDelete(id: string): Promise<void> {
    await this.db.run('UPDATE categories SET deleted_at=?, updated_at=? WHERE id=?', [nowMs(), nowMs(), id]);
    await this.db.run('UPDATE products SET category_id=NULL, updated_at=? WHERE category_id=?', [nowMs(), id]);
  }
}
