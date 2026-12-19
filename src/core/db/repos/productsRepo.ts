import type { SqlExecutor } from '../driver';
import { generateId } from '../../utils/id';
import { nowMs } from '../../utils/date';

export type Product = {
  id: string;
  barcode: string | null;
  sku: string | null;
  name: string;
  category_id: string | null;
  unit: string;
  cost_price: number;
  sell_price: number;
  track_stock: number;
  stock_qty: number;
  min_stock: number;
  is_active: number;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
};

export type ProductInput = {
  barcode?: string | null;
  sku?: string | null;
  name: string;
  category_id?: string | null;
  unit: string;
  cost_price: number;
  sell_price: number;
  track_stock: number;
  stock_qty?: number; // initial stock on create
  min_stock: number;
  is_active: number;
};

export class ProductsRepo {
  constructor(private readonly db: SqlExecutor) {}

  async list(opts?: { search?: string; categoryId?: string; limit?: number; offset?: number; activeOnly?: boolean }): Promise<Product[]> {
    const where: string[] = ['deleted_at IS NULL'];
    const params: Array<string | number | null> = [];
    if (opts?.activeOnly) where.push('is_active = 1');
    if (opts?.categoryId) { where.push('category_id = ?'); params.push(opts.categoryId); }
    if (opts?.search) {
      const q = `%${opts.search.toLowerCase()}%`;
      where.push('(lower(name) LIKE ? OR lower(COALESCE(barcode,\'\')) LIKE ? OR lower(COALESCE(sku,\'\')) LIKE ?)');
      params.push(q, q, q);
    }
    const limit = opts?.limit ?? 50;
    const offset = opts?.offset ?? 0;
    params.push(limit, offset);
    return this.db.query<Product>(
      `SELECT * FROM products WHERE ${where.join(' AND ')} ORDER BY name COLLATE NOCASE LIMIT ? OFFSET ?`,
      params,
    );
  }

  async getById(id: string): Promise<Product | null> {
    const rows = await this.db.query<Product>('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL', [id]);
    return rows[0] ?? null;
  }

  async getByBarcode(barcode: string): Promise<Product | null> {
    const rows = await this.db.query<Product>(
      'SELECT * FROM products WHERE barcode = ? AND deleted_at IS NULL LIMIT 1',
      [barcode],
    );
    return rows[0] ?? null;
  }

  async create(input: ProductInput): Promise<Product> {
    const t = nowMs();
    const row: Product = {
      id: generateId(),
      barcode: input.barcode || null,
      sku: input.sku || null,
      name: input.name,
      category_id: input.category_id || null,
      unit: input.unit,
      cost_price: input.cost_price,
      sell_price: input.sell_price,
      track_stock: input.track_stock,
      stock_qty: input.track_stock ? (input.stock_qty ?? 0) : 0,
      min_stock: input.min_stock,
      is_active: input.is_active,
      created_at: t,
      updated_at: t,
      deleted_at: null,
    };
    await this.db.run(
      `INSERT INTO products(id,barcode,sku,name,category_id,unit,cost_price,sell_price,track_stock,stock_qty,min_stock,is_active,created_at,updated_at,deleted_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [row.id, row.barcode, row.sku, row.name, row.category_id, row.unit, row.cost_price, row.sell_price, row.track_stock, row.stock_qty, row.min_stock, row.is_active, row.created_at, row.updated_at, row.deleted_at],
    );
    return row;
  }

  async update(id: string, input: Omit<ProductInput, 'stock_qty'>): Promise<void> {
    await this.db.run(
      `UPDATE products SET barcode=?, sku=?, name=?, category_id=?, unit=?, cost_price=?, sell_price=?, track_stock=?, min_stock=?, is_active=?, updated_at=?
       WHERE id=? AND deleted_at IS NULL`,
      [input.barcode || null, input.sku || null, input.name, input.category_id || null, input.unit, input.cost_price, input.sell_price, input.track_stock, input.min_stock, input.is_active, nowMs(), id],
    );
  }

  async softDelete(id: string): Promise<void> {
    await this.db.run('UPDATE products SET deleted_at=?, updated_at=?, is_active=0 WHERE id=?', [nowMs(), nowMs(), id]);
  }
}
