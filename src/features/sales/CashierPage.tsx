import { useEffect, useMemo, useState } from 'preact/hooks';
import { getDb, getOwnerId } from '@/core/db';
import { ProductsRepo } from '@/core/db/repos/productsRepo';
import type { Product } from '@/core/db/repos/productsRepo';
import { completeSale } from './salesService';
import { formatRupiah, roundToStep } from '@/core/utils/money';
import { generateId } from '@/core/utils/id';

type CartLine = { product: Product; qty: number };

export function CashierPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [q, setQ] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [payOpen, setPayOpen] = useState(false);
  const [tendered, setTendered] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [saleId, setSaleId] = useState(() => generateId());

  const load = async (query?: string) => {
    const rows = await new ProductsRepo(getDb()).list({ search: query || undefined, activeOnly: true, limit: 100 });
    setProducts(rows);
  };
  useEffect(() => { void load(q); }, [q]);

  const add = (p: Product) => {
    setCart((prev) => {
      const i = prev.findIndex((x) => x.product.id === p.id);
      if (i >= 0) {
        const next = [...prev];
        next[i] = { ...next[i], qty: next[i].qty + 1 };
        return next;
      }
      return [...prev, { product: p, qty: 1 }];
    });
  };
  const inc = (id: string, d: number) => setCart((prev) => prev.map((l) => l.product.id === id ? { ...l, qty: Math.max(0, l.qty + d) } : l).filter((l) => l.qty > 0));
  const clear = () => { if (cart.length && confirm('Kosongkan keranjang?')) setCart([]); };

  const subtotal = useMemo(() => cart.reduce((s, l) => s + l.product.sell_price * l.qty, 0), [cart]);
  const rounding = roundToStep(subtotal, 0) - subtotal; // MVP default 0
  const total = subtotal + rounding;
  const tender = Number(tendered || 0);
  const change = tender - total;
  const canPay = cart.length > 0 && tender >= total && !busy;

  const quicks = useMemo(() => {
    if (total <= 0) return [0];
    const denoms = [5000, 10000, 20000, 50000, 100000];
    const set = new Set<number>([total]);
    for (const d of denoms) {
      const v = Math.ceil(total / d) * d;
      if (v >= total) set.add(v);
    }
    return Array.from(set).sort((a, b) => a - b).slice(0, 4);
  }, [total]);

  const pay = async () => {
    if (!canPay) return;
    setBusy(true); setMsg(null);
    try {
      const result = await completeSale(getDb(), {
        id: saleId,
        items: cart.map((l) => ({ productId: l.product.id, qty: l.qty })),
        payments: [{ method: 'cash', tendered: tender }],
        cashierId: getOwnerId(),
      });
      setMsg({ ok: true, text: `Transaksi berhasil: ${result.sale.receipt_no} • Kembalian ${formatRupiah(result.sale.change_total)}` });
      setCart([]);
      setTendered('');
      setPayOpen(false);
      setSaleId(generateId());
      await load(q);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Gagal menyimpan transaksi' });
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-xl font-bold">Kasir</h1>
        <div className="text-sm text-text-muted">{cart.length} item • {formatRupiah(subtotal)}</div>
      </div>
      {msg && <div className={`p-3 rounded border ${msg.ok ? 'border-success text-success' : 'border-danger text-danger'} bg-surface`}>{msg.text}</div>}
      <input className="w-full min-h-[44px] px-3 rounded border border-border bg-surface" placeholder="Cari produk / barcode..." value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 grid grid-cols-2 md:grid-cols-3 gap-3">
          {products.map((p) => (
            <button key={p.id} className="text-left rounded-lg border border-border bg-surface p-3 hover:bg-surface-2 min-h-[96px]" onClick={() => add(p)}>
              <div className="font-medium text-sm line-clamp-2">{p.name}</div>
              <div className="text-primary font-semibold mt-1">{formatRupiah(p.sell_price)}</div>
              <div className="text-xs text-text-muted mt-1">Stok: {p.track_stock ? p.stock_qty : '-'}</div>
            </button>
          ))}
          {products.length === 0 && <p className="text-text-muted text-sm col-span-full">Produk tidak ditemukan.</p>}
        </div>

        <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Keranjang</h2>
            {cart.length > 0 && <button className="text-xs text-danger" onClick={clear}>Kosongkan</button>}
          </div>
          <div className="space-y-2 max-h-[40vh] overflow-auto">
            {cart.map((l) => (
              <div key={l.product.id} className="flex items-center gap-2 border-b border-border pb-2">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{l.product.name}</div>
                  <div className="text-xs text-text-muted">{formatRupiah(l.product.sell_price)}</div>
                </div>
                <div className="flex items-center gap-1">
                  <button className="w-8 h-8 rounded border border-border" onClick={() => inc(l.product.id, -1)}>-</button>
                  <span className="w-8 text-center text-sm">{l.qty}</span>
                  <button className="w-8 h-8 rounded border border-border" onClick={() => inc(l.product.id, 1)}>+</button>
                </div>
                <div className="w-20 text-right text-sm font-medium">{formatRupiah(l.product.sell_price * l.qty)}</div>
              </div>
            ))}
            {cart.length === 0 && <p className="text-sm text-text-muted">Keranjang kosong.</p>}
          </div>
          <div className="border-t border-border pt-2 space-y-1 text-sm">
            <Row label="Subtotal" value={formatRupiah(subtotal)} />
            <Row label="Total" value={formatRupiah(total)} bold />
          </div>
          <button className="w-full min-h-[48px] rounded bg-primary text-on-primary font-semibold disabled:opacity-50" disabled={cart.length === 0} onClick={() => { setTendered(String(total)); setPayOpen(true); }}>Bayar</button>
        </div>
      </div>

      {payOpen && (
        <div className="fixed inset-0 z-30 bg-black/40 flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-lg bg-surface border border-border p-5 space-y-4">
            <h2 className="text-lg font-semibold">Bayar Tunai</h2>
            <div className="text-sm text-text-muted">Total</div>
            <div className="text-3xl font-bold">{formatRupiah(total)}</div>
            <div className="flex gap-2 flex-wrap">
              {quicks.map((v) => (
                <button key={v} className="px-3 py-2 rounded border border-border text-sm" onClick={() => setTendered(String(v))}>
                  {v === total ? 'Uang pas' : formatRupiah(v)}
                </button>
              ))}
            </div>
            <label className="block text-sm space-y-1">
              <span className="text-text-muted">Uang diterima</span>
              <input className="w-full min-h-[48px] px-3 rounded border border-border bg-bg text-lg" inputMode="numeric" value={tendered} onInput={(e) => setTendered((e.target as HTMLInputElement).value.replace(/[^0-9]/g, ''))} />
            </label>
            <div className={`text-lg font-semibold ${change >= 0 ? 'text-success' : 'text-danger'}`}>
              {change >= 0 ? `Kembalian: ${formatRupiah(change)}` : `Kurang: ${formatRupiah(-change)}`}
            </div>
            <div className="flex gap-2">
              <button className="flex-1 min-h-[48px] rounded bg-primary text-on-primary font-semibold disabled:opacity-50" disabled={!canPay} onClick={() => void pay()}>{busy ? 'Menyimpan...' : 'Selesaikan'}</button>
              <button className="min-h-[48px] px-4 rounded border border-border" onClick={() => setPayOpen(false)} disabled={busy}>Batal</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return <div className={`flex justify-between ${bold ? 'font-semibold text-base' : ''}`}><span>{label}</span><span>{value}</span></div>;
}
