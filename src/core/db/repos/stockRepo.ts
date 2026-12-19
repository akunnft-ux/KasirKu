import type { SqlExecutor } from '../driver';
import { generateId } from '../../utils/id';
import { nowMs } from '../../utils/date';

export type StockMovement = {
  id: string;
  product_id: string;
  type: string;
  qty_delta: number;
  qty_after: number;
  ref_type: string | null;
  ref_id: string | null;
  note: string | null;
  created_by: string;
  created_at: number;
};

export class StockRepo {
  constructor(private readonly db: SqlExecutor) {}

  async addMovement(input: Omit<StockMovement, 'id' | 'created_at'>): Promise<StockMovement> {
    const row: StockMovement = { id: generateId(), created_at: nowMs(), ...input };
    await this.db.run(
      `INSERT INTO stock_movements(id,product_id,type,qty_delta,qty_after,ref_type,ref_id,note,created_by,created_at)
       VALUES(?,?,?,?,?,?,?,?,?,?)`,
      [row.id, row.product_id, row.type, row.qty_delta, row.qty_after, row.ref_type, row.ref_id, row.note, row.created_by, row.created_at],
    );
    await this.db.run('UPDATE products SET stock_qty=?, updated_at=? WHERE id=?', [row.qty_after, row.created_at, row.product_id]);
    return row;
  }

  async listByProduct(productId: string, limit = 100): Promise<StockMovement[]> {
    return this.db.query<StockMovement>(
      'SELECT * FROM stock_movements WHERE product_id=? ORDER BY created_at DESC LIMIT ?',
      [productId, limit],
    );
  }
}
