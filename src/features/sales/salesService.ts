import type { DbDriver } from '@/core/db';
import { ProductsRepo } from '@/core/db/repos/productsRepo';
import { SalesRepo } from '@/core/db/repos/salesRepo';
import { StockRepo } from '@/core/db/repos/stockRepo';
import { CountersRepo } from '@/core/db/repos/countersRepo';
import { SettingsRepo } from '@/core/db/repos/settingsRepo';
import { generateId } from '@/core/utils/id';
import { nowMs } from '@/core/utils/date';
import { roundToStep } from '@/core/utils/money';
import { DEFAULTS } from '@/core/config';

export type SaleCartItem = { productId: string; qty: number };
export type SalePaymentInput = { method: string; tendered: number };

export type CompleteSaleInput = {
  id: string;
  items: SaleCartItem[];
  payments: SalePaymentInput[];
  note?: string | null;
  cashierId: string;
};

export async function completeSale(db: DbDriver, input: CompleteSaleInput) {
  return db.transaction(async (tx) => {
    const sales = new SalesRepo(tx);
    const productsRepo = new ProductsRepo(tx);
    const stockRepo = new StockRepo(tx);
    const counters = new CountersRepo(tx);
    const settings = new SettingsRepo(tx);

    const existing = await sales.getById(input.id);
    if (existing) {
      const items = await sales.getItems(existing.id);
      const payments = await sales.getPayments(existing.id);
      return { sale: existing, items, payments, idempotent: true };
    }

    if (input.items.length === 0) throw new Error('Keranjang kosong');
    if (input.payments.length === 0) throw new Error('Pembayaran kosong');

    const roundingStep = Number((await settings.get('cash_rounding')) ?? DEFAULTS.CASH_ROUNDING) as 0 | 50 | 100 | 500;
    const prefix = (await settings.get('receipt_prefix')) ?? DEFAULTS.RECEIPT_PREFIX;

    type Line = { productId: string; name: string; barcode: string | null; unit: string; qty: number; unitPrice: number; costPrice: number; discountAmount: number; lineTotal: number; trackStock: number; stockQty: number };
    const lines: Line[] = [];
    for (const item of input.items) {
      if (item.qty <= 0) throw new Error('Qty tidak valid');
      const p = await productsRepo.getById(item.productId);
      if (!p || p.is_active !== 1) throw new Error(`Produk tidak tersedia: ${item.productId}`);
      const unitPrice = p.sell_price; // PricingService MVP
      const lineTotal = unitPrice * item.qty;
      lines.push({
        productId: p.id,
        name: p.name,
        barcode: p.barcode,
        unit: p.unit,
        qty: item.qty,
        unitPrice,
        costPrice: p.cost_price,
        discountAmount: 0,
        lineTotal,
        trackStock: p.track_stock,
        stockQty: p.stock_qty,
      });
    }

    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
    const discountTotal = 0;
    const taxTotal = 0;
    const beforeRounding = subtotal - discountTotal + taxTotal;
    const rounded = roundToStep(beforeRounding, roundingStep);
    const rounding = rounded - beforeRounding;
    const grandTotal = rounded;
    const tenderedTotal = input.payments.reduce((s, p) => s + p.tendered, 0);
    const amountTotal = input.payments.reduce((s, p) => s + (p.method === 'cash' ? grandTotal : p.tendered), 0);
    if (tenderedTotal < grandTotal) throw new Error('Uang diterima kurang');
    const changeTotal = tenderedTotal - grandTotal;

    const seq = await counters.next('receipt_no');
    const receiptNo = `${prefix}-${String(seq).padStart(6, '0')}`;
    const t = nowMs();

    const sale = {
      id: input.id,
      receipt_no: receiptNo,
      cashier_id: input.cashierId,
      status: 'completed',
      subtotal,
      discount_total: discountTotal,
      tax_total: taxTotal,
      rounding,
      grand_total: grandTotal,
      tendered_total: tenderedTotal,
      change_total: changeTotal,
      note: input.note ?? null,
      sold_at: t,
      voided_at: null,
      voided_by: null,
      void_reason: null,
      created_at: t,
      updated_at: t,
    };

    await sales.insertSale(sale);

    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      await sales.insertItem({
        id: generateId(),
        sale_id: sale.id,
        product_id: l.productId,
        product_name: l.name,
        barcode: l.barcode,
        unit: l.unit,
        qty: l.qty,
        unit_price: l.unitPrice,
        cost_price: l.costPrice,
        discount_amount: l.discountAmount,
        line_total: l.lineTotal,
        position: i,
      });

      if (l.trackStock === 1) {
        const nextQty = l.stockQty - l.qty;
        await stockRepo.addMovement({
          product_id: l.productId,
          type: 'sale',
          qty_delta: -l.qty,
          qty_after: nextQty,
          ref_type: 'sale',
          ref_id: sale.id,
          note: null,
          created_by: input.cashierId,
        });
      }
    }

    for (const p of input.payments) {
      await sales.insertPayment({
        id: generateId(),
        sale_id: sale.id,
        method: p.method,
        amount: p.method === 'cash' ? grandTotal : p.tendered,
        tendered: p.tendered,
        reference: null,
        created_at: t,
      });
    }

    if (amountTotal < grandTotal && input.payments.some((p) => p.method !== 'cash')) {
      throw new Error('Pembayaran tidak valid');
    }

    const items = await sales.getItems(sale.id);
    const payments = await sales.getPayments(sale.id);
    return { sale, items, payments, idempotent: false };
  });
}

export async function voidSale(db: DbDriver, input: { saleId: string; reason: string; actorId: string }) {
  return db.transaction(async (tx) => {
    const sales = new SalesRepo(tx);
    const stockRepo = new StockRepo(tx);
    const productsRepo = new ProductsRepo(tx);
    const sale = await sales.getById(input.saleId);
    if (!sale) throw new Error('Transaksi tidak ditemukan');
    if (sale.status === 'void') throw new Error('Transaksi sudah void');
    const items = await sales.getItems(sale.id);
    for (const item of items) {
      const p = await productsRepo.getById(item.product_id);
      if (p && p.track_stock === 1) {
        const nextQty = p.stock_qty + item.qty;
        await stockRepo.addMovement({
          product_id: p.id,
          type: 'sale_void',
          qty_delta: item.qty,
          qty_after: nextQty,
          ref_type: 'sale',
          ref_id: sale.id,
          note: input.reason,
          created_by: input.actorId,
        });
      }
    }
    await sales.markVoid(sale.id, input.actorId, input.reason);
    return { ok: true };
  });
}
