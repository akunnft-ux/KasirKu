import { useEffect, useState } from 'preact/hooks';
import { listSales, getSaleDetail } from './historyService';
import { formatRupiah } from '@/core/utils/money';
import { formatDateTime } from '@/core/utils/date';
import { voidSale } from '@/features/sales';
import { getDb, getOwnerId } from '@/core/db';
import type { Sale, SaleItem, Payment } from '@/core/db/repos/salesRepo';

type Detail = { sale: Sale; items: SaleItem[]; payments: Payment[] };

export function HistoryPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [selected, setSelected] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => { setSales(await listSales(100, 0)); };
  useEffect(() => { void load(); }, []);

  const open = async (id: string) => {
    setErr(null);
    const d = await getSaleDetail(id);
    setSelected(d);
  };

  const onVoid = async () => {
    if (!selected) return;
    const reason = prompt('Alasan void:');
    if (!reason?.trim()) return;
    if (!confirm(`Void transaksi ${selected.sale.receipt_no}?`)) return;
    setBusy(true); setErr(null);
    try {
      await voidSale(getDb(), { saleId: selected.sale.id, reason: reason.trim(), actorId: getOwnerId() });
      await load();
      await open(selected.sale.id);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Gagal void'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Riwayat</h1>
      {err && <div className="p-3 rounded border border-danger text-danger bg-surface">{err}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-lg border border-border bg-surface overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-text-muted"><tr><th className="text-left p-3">Struk</th><th className="text-left p-3">Waktu</th><th className="text-right p-3">Total</th></tr></thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id} className="border-t border-border cursor-pointer hover:bg-surface-2" onClick={() => void open(s.id)}>
                  <td className="p-3"><div className="font-medium">{s.receipt_no}</div>{s.status === 'void' && <span className="text-xs text-danger font-semibold">VOID</span>}</td>
                  <td className="p-3 text-text-muted">{formatDateTime(s.sold_at)}</td>
                  <td className="p-3 text-right">{formatRupiah(s.grand_total)}</td>
                </tr>
              ))}
              {sales.length === 0 && <tr><td className="p-4 text-text-muted" colSpan={3}>Belum ada transaksi.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
          {!selected && <p className="text-sm text-text-muted">Pilih transaksi untuk melihat detail.</p>}
          {selected && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">{selected.sale.receipt_no}</div>
                  <div className="text-xs text-text-muted">{formatDateTime(selected.sale.sold_at)}</div>
                </div>
                {selected.sale.status !== 'void' && <button className="px-3 py-2 rounded border border-danger text-danger text-sm" disabled={busy} onClick={() => void onVoid()}>Void</button>}
                {selected.sale.status === 'void' && <span className="text-danger font-semibold">VOID</span>}
              </div>
              <div className="space-y-1">
                {selected.items.map((it) => (
                  <div key={it.id} className="flex justify-between text-sm">
                    <span>{it.product_name} x{it.qty}</span><span>{formatRupiah(it.line_total)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-border pt-2 text-sm space-y-1">
                <div className="flex justify-between"><span>Total</span><span className="font-semibold">{formatRupiah(selected.sale.grand_total)}</span></div>
                <div className="flex justify-between text-text-muted"><span>Bayar</span><span>{formatRupiah(selected.sale.tendered_total)}</span></div>
                <div className="flex justify-between text-text-muted"><span>Kembali</span><span>{formatRupiah(selected.sale.change_total)}</span></div>
              </div>
              {selected.sale.void_reason && <div className="text-xs text-danger">Alasan void: {selected.sale.void_reason}</div>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
