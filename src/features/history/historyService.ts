import { getDb } from '@/core/db';
import { SalesRepo } from '@/core/db/repos/salesRepo';

export async function listSales(limit = 50, offset = 0) {
  return new SalesRepo(getDb()).listRecent(limit, offset);
}

export async function getSaleDetail(saleId: string) {
  const repo = new SalesRepo(getDb());
  const sale = await repo.getById(saleId);
  if (!sale) return null;
  const [items, payments] = await Promise.all([repo.getItems(saleId), repo.getPayments(saleId)]);
  return { sale, items, payments };
}
