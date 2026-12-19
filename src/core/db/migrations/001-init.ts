import type { Migration } from '../migrator';

export const migration001: Migration = {
  version: 1,
  name: 'init',
  async up(tx) {
    await tx.run(`CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );`);

    await tx.run(`CREATE TABLE IF NOT EXISTS counters (
      key TEXT PRIMARY KEY,
      value INTEGER NOT NULL
    );`);

    await tx.run(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      pin_hash TEXT,
      pin_salt TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER
    );`);

    await tx.run(`CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER
    );`);
    await tx.run(
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_categories_name ON categories(name COLLATE NOCASE) WHERE deleted_at IS NULL;`,
    );

    await tx.run(`CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      barcode TEXT,
      sku TEXT,
      name TEXT NOT NULL,
      category_id TEXT REFERENCES categories(id),
      unit TEXT NOT NULL DEFAULT 'pcs',
      cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
      sell_price INTEGER NOT NULL CHECK (sell_price >= 0),
      track_stock INTEGER NOT NULL DEFAULT 1,
      stock_qty INTEGER NOT NULL DEFAULT 0,
      min_stock INTEGER NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER
    );`);
    await tx.run(
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_products_barcode ON products(barcode) WHERE barcode IS NOT NULL AND deleted_at IS NULL;`,
    );
    await tx.run(`CREATE INDEX IF NOT EXISTS ix_products_name ON products(name COLLATE NOCASE);`);
    await tx.run(`CREATE INDEX IF NOT EXISTS ix_products_category ON products(category_id);`);

    await tx.run(`CREATE TABLE IF NOT EXISTS product_photos (
      product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
      mime TEXT NOT NULL,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      data_b64 TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );`);

    await tx.run(`CREATE TABLE IF NOT EXISTS stock_movements (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id),
      type TEXT NOT NULL,
      qty_delta INTEGER NOT NULL,
      qty_after INTEGER NOT NULL,
      ref_type TEXT,
      ref_id TEXT,
      note TEXT,
      created_by TEXT NOT NULL REFERENCES users(id),
      created_at INTEGER NOT NULL
    );`);
    await tx.run(
      `CREATE INDEX IF NOT EXISTS ix_stock_mov_product ON stock_movements(product_id, created_at);`,
    );

    await tx.run(`CREATE TABLE IF NOT EXISTS sales (
      id TEXT PRIMARY KEY,
      receipt_no TEXT NOT NULL UNIQUE,
      cashier_id TEXT NOT NULL REFERENCES users(id),
      status TEXT NOT NULL DEFAULT 'completed',
      subtotal INTEGER NOT NULL,
      discount_total INTEGER NOT NULL DEFAULT 0,
      tax_total INTEGER NOT NULL DEFAULT 0,
      rounding INTEGER NOT NULL DEFAULT 0,
      grand_total INTEGER NOT NULL,
      tendered_total INTEGER NOT NULL,
      change_total INTEGER NOT NULL DEFAULT 0,
      note TEXT,
      sold_at INTEGER NOT NULL,
      voided_at INTEGER,
      voided_by TEXT REFERENCES users(id),
      void_reason TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );`);
    await tx.run(`CREATE INDEX IF NOT EXISTS ix_sales_sold_at ON sales(sold_at);`);

    await tx.run(`CREATE TABLE IF NOT EXISTS sale_items (
      id TEXT PRIMARY KEY,
      sale_id TEXT NOT NULL REFERENCES sales(id),
      product_id TEXT NOT NULL REFERENCES products(id),
      product_name TEXT NOT NULL,
      barcode TEXT,
      unit TEXT NOT NULL,
      qty INTEGER NOT NULL CHECK (qty > 0),
      unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
      cost_price INTEGER NOT NULL DEFAULT 0,
      discount_amount INTEGER NOT NULL DEFAULT 0,
      line_total INTEGER NOT NULL,
      position INTEGER NOT NULL
    );`);
    await tx.run(`CREATE INDEX IF NOT EXISTS ix_sale_items_sale ON sale_items(sale_id);`);
    await tx.run(`CREATE INDEX IF NOT EXISTS ix_sale_items_product ON sale_items(product_id);`);

    await tx.run(`CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      sale_id TEXT NOT NULL REFERENCES sales(id),
      method TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK (amount >= 0),
      tendered INTEGER NOT NULL CHECK (tendered >= 0),
      reference TEXT,
      created_at INTEGER NOT NULL
    );`);
    await tx.run(`CREATE INDEX IF NOT EXISTS ix_payments_sale ON payments(sale_id);`);
  },
};
