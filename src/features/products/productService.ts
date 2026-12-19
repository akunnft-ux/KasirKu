import { getDb } from '@/core/db';
import { ProductsRepo } from '@/core/db/repos/productsRepo';
import { CategoriesRepo } from '@/core/db/repos/categoriesRepo';
import { StockRepo } from '@/core/db/repos/stockRepo';
import type { ProductInput } from '@/core/db/repos/productsRepo';

export async function listProducts(opts?: { search?: string; categoryId?: string; limit?: number; offset?: number; activeOnly?: boolean }) {
  return new ProductsRepo(getDb()).list(opts);
}
export async function listCategories() {
  return new CategoriesRepo(getDb()).list();
}
export async function createCategory(name: string) {
  return new CategoriesRepo(getDb()).create(name.trim());
}
export async function createProduct(input: ProductInput, createdBy: string) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const repo = new ProductsRepo(tx);
    const stock = new StockRepo(tx);
    const p = await repo.create(input);
    if (p.track_stock === 1 && p.stock_qty !== 0) {
      await stock.addMovement({
        product_id: p.id,
        type: 'opening',
        qty_delta: p.stock_qty,
        qty_after: p.stock_qty,
        ref_type: 'product',
        ref_id: p.id,
        note: 'Stok awal',
        created_by: createdBy,
      });
    }
    return p;
  });
}
export async function updateProduct(id: string, input: Omit<ProductInput, 'stock_qty'>) {
  return new ProductsRepo(getDb()).update(id, input);
}
export async function deleteProduct(id: string) {
  return new ProductsRepo(getDb()).softDelete(id);
}
