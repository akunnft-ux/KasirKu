import type { SqlExecutor } from '../driver';
import { nowMs } from '../../utils/date';

export type Sale = {
  id: string;
  receipt_no: string;
  cashier_id: string;
  status: string;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  rounding: number;
  grand_total: number;
  tendered_total: number;
  change_total: number;
  note: string | null;
  sold_at: number;
  voided_at: number | null;
  voided_by: string | null;
  void_reason: string | null;
  created_at: number;
  updated_at: number;
};

export type SaleItem = {
  id: string;
  sale_id: string;
  product_id: string;
  product_name: string;
  barcode: string | null;
  unit: string;
  qty: number;
  unit_price: number;
  cost_price: number;
  discount_amount: number;
  line_total: number;
  position: number;
};

export type Payment = {
  id: string;
  sale_id: string;
  method: string;
  amount: number;
  tendered: number;
  reference: string | null;
  created_at: number;
};

export class SalesRepo {
  constructor(private readonly db: SqlExecutor) {}

  async getById(id: string): Promise<Sale | null> {
    const rows = await this.db.query<Sale>('SELECT * FROM sales WHERE id = ?', [id]);
    return rows[0] ?? null;
  }

  async getItems(saleId: string): Promise<SaleItem[]> {
    return this.db.query<SaleItem>('SELECT * FROM sale_items WHERE sale_id=? ORDER BY position', [saleId]);
  }

  async getPayments(saleId: string): Promise<Payment[]> {
    return this.db.query<Payment>('SELECT * FROM payments WHERE sale_id=? ORDER BY created_at', [saleId]);
  }

  async listRecent(limit = 50, offset = 0): Promise<Sale[]> {
    return this.db.query<Sale>('SELECT * FROM sales ORDER BY sold_at DESC LIMIT ? OFFSET ?', [limit, offset]);
  }

  async insertSale(sale: Sale): Promise<void> {
    await this.db.run(
      `INSERT INTO sales(id,receipt_no,cashier_id,status,subtotal,discount_total,tax_total,rounding,grand_total,tendered_total,change_total,note,sold_at,voided_at,voided_by,void_reason,created_at,updated_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [sale.id, sale.receipt_no, sale.cashier_id, sale.status, sale.subtotal, sale.discount_total, sale.tax_total, sale.rounding, sale.grand_total, sale.tendered_total, sale.change_total, sale.note, sale.sold_at, sale.voided_at, sale.voided_by, sale.void_reason, sale.created_at, sale.updated_at],
    );
  }

  async insertItem(item: SaleItem): Promise<void> {
    await this.db.run(
      `INSERT INTO sale_items(id,sale_id,product_id,product_name,barcode,unit,qty,unit_price,cost_price,discount_amount,line_total,position)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
      [item.id, item.sale_id, item.product_id, item.product_name, item.barcode, item.unit, item.qty, item.unit_price, item.cost_price, item.discount_amount, item.line_total, item.position],
    );
  }

  async insertPayment(p: Payment): Promise<void> {
    await this.db.run(
      `INSERT INTO payments(id,sale_id,method,amount,tendered,reference,created_at)
       VALUES(?,?,?,?,?,?,?)`,
      [p.id, p.sale_id, p.method, p.amount, p.tendered, p.reference, p.created_at],
    );
  }

  async markVoid(saleId: string, by: string, reason: string): Promise<void> {
    const t = nowMs();
    await this.db.run('UPDATE sales SET status=?, voided_at=?, voided_by=?, void_reason=?, updated_at=? WHERE id=?', ['void', t, by, reason, t, saleId]);
  }
}
