import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { listProducts, listCategories, createProduct, updateProduct, deleteProduct, createCategory } from './productService';
import { getOwnerId } from '@/core/db';
import { formatRupiah, parseRupiah } from '@/core/utils/money';
import type { Product } from '@/core/db/repos/productsRepo';
import type { Category } from '@/core/db/repos/categoriesRepo';

const empty = { name: '', barcode: '', sku: '', category_id: '', unit: 'pcs', cost_price: '0', sell_price: '0', track_stock: true, stock_qty: '0', min_stock: '0', is_active: true };

export function ProductsPage() {
  const [items, setItems] = useState<Product[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(empty);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const [p, c] = await Promise.all([listProducts({ search: q || undefined, limit: 100 }), listCategories()]);
    setItems(p); setCats(c);
  };
  useEffect(() => { void load(); }, [q]);

  const openNew = () => { setEditing(null); setForm(empty); setErr(null); setShowForm(true); };
  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({ name: p.name, barcode: p.barcode ?? '', sku: p.sku ?? '', category_id: p.category_id ?? '', unit: p.unit, cost_price: String(p.cost_price), sell_price: String(p.sell_price), track_stock: p.track_stock === 1, stock_qty: String(p.stock_qty), min_stock: String(p.min_stock), is_active: p.is_active === 1 });
    setErr(null); setShowForm(true);
  };

  const save = async () => {
    setErr(null); setLoading(true);
    try {
      const input = {
        name: form.name.trim(),
        barcode: form.barcode.trim() || null,
        sku: form.sku.trim() || null,
        category_id: form.category_id || null,
        unit: form.unit.trim() || 'pcs',
        cost_price: parseRupiah(form.cost_price),
        sell_price: parseRupiah(form.sell_price),
        track_stock: form.track_stock ? 1 : 0,
        min_stock: Number(form.min_stock || 0),
        is_active: form.is_active ? 1 : 0,
      };
      if (!input.name) throw new Error('Nama wajib diisi');
      if (input.sell_price < 0) throw new Error('Harga jual tidak valid');
      if (editing) {
        await updateProduct(editing.id, input);
      } else {
        await createProduct({ ...input, stock_qty: Number(form.stock_qty || 0) }, getOwnerId());
      }
      setShowForm(false);
      await load();
    } catch (e) { setErr(e instanceof Error ? e.message : 'Gagal simpan'); }
    finally { setLoading(false); }
  };

  const onDelete = async (p: Product) => {
    if (!confirm(`Hapus produk "${p.name}"?`)) return;
    await deleteProduct(p.id); await load();
  };

  const onAddCat = async () => {
    const name = prompt('Nama kategori baru:');
    if (!name?.trim()) return;
    await createCategory(name); await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-xl font-bold">Produk</h1>
        <button className="min-h-[44px] px-4 rounded bg-primary text-on-primary font-medium" onClick={openNew}>+ Produk</button>
      </div>
      <div className="flex gap-2 flex-wrap">
        <input className="flex-1 min-w-[200px] min-h-[44px] px-3 rounded border border-border bg-surface" placeholder="Cari nama / barcode / SKU" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
        <button className="min-h-[44px] px-3 rounded border border-border bg-surface" onClick={() => void onAddCat()}>+ Kategori</button>
      </div>

      {showForm && (
        <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <h2 className="font-semibold">{editing ? 'Edit Produk' : 'Produk Baru'}</h2>
          {err && <p className="text-sm text-danger">{err}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Nama*"><input className="w-full min-h-[44px] px-3 rounded border border-border bg-bg text-text" value={form.name} onInput={(e) => setForm({ ...form, name: (e.target as HTMLInputElement).value })} /></Field>
            <Field label="Barcode"><input className="w-full min-h-[44px] px-3 rounded border border-border bg-bg text-text" value={form.barcode} onInput={(e) => setForm({ ...form, barcode: (e.target as HTMLInputElement).value })} /></Field>
            <Field label="SKU"><input className="w-full min-h-[44px] px-3 rounded border border-border bg-bg text-text" value={form.sku} onInput={(e) => setForm({ ...form, sku: (e.target as HTMLInputElement).value })} /></Field>
            <Field label="Kategori">
              <select className="w-full min-h-[44px] px-3 rounded border border-border bg-bg text-text" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: (e.target as HTMLSelectElement).value })}>
                <option value="">Tanpa kategori</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Satuan"><input className="w-full min-h-[44px] px-3 rounded border border-border bg-bg text-text" value={form.unit} onInput={(e) => setForm({ ...form, unit: (e.target as HTMLInputElement).value })} /></Field>
            <Field label="Harga beli (Rp)"><input className="w-full min-h-[44px] px-3 rounded border border-border bg-bg text-text" inputMode="numeric" value={form.cost_price} onInput={(e) => setForm({ ...form, cost_price: (e.target as HTMLInputElement).value })} /></Field>
            <Field label="Harga jual (Rp)*"><input className="w-full min-h-[44px] px-3 rounded border border-border bg-bg text-text" inputMode="numeric" value={form.sell_price} onInput={(e) => setForm({ ...form, sell_price: (e.target as HTMLInputElement).value })} /></Field>
            <Field label="Stok minimum"><input className="w-full min-h-[44px] px-3 rounded border border-border bg-bg text-text" inputMode="numeric" value={form.min_stock} onInput={(e) => setForm({ ...form, min_stock: (e.target as HTMLInputElement).value })} /></Field>
            {!editing && <Field label="Stok awal"><input className="w-full min-h-[44px] px-3 rounded border border-border bg-bg text-text" inputMode="numeric" value={form.stock_qty} onInput={(e) => setForm({ ...form, stock_qty: (e.target as HTMLInputElement).value })} /></Field>}
          </div>
          <div className="flex gap-4 flex-wrap text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.track_stock} onChange={(e) => setForm({ ...form, track_stock: (e.target as HTMLInputElement).checked })} /> Lacak stok</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: (e.target as HTMLInputElement).checked })} /> Aktif</label>
          </div>
          <div className="flex gap-2">
            <button className="min-h-[44px] px-4 rounded bg-primary text-on-primary font-medium" disabled={loading} onClick={() => void save()}>{loading ? 'Menyimpan...' : 'Simpan'}</button>
            <button className="min-h-[44px] px-4 rounded border border-border" onClick={() => setShowForm(false)}>Batal</button>
          </div>
        </div>
      )}

      <div className="rounded-lg border border-border bg-surface overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-text-muted">
            <tr><th className="text-left p-3">Nama</th><th className="text-left p-3">Barcode</th><th className="text-right p-3">Harga</th><th className="text-right p-3">Stok</th><th className="p-3">Aksi</th></tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id} className="border-t border-border">
                <td className="p-3"><div className="font-medium">{p.name}</div><div className="text-xs text-text-muted">{p.unit}{p.is_active ? '' : ' • nonaktif'}</div></td>
                <td className="p-3 text-text-muted">{p.barcode || '-'}</td>
                <td className="p-3 text-right">{formatRupiah(p.sell_price)}</td>
                <td className="p-3 text-right">{p.track_stock ? p.stock_qty : '-'}</td>
                <td className="p-3 text-right whitespace-nowrap">
                  <button className="px-2 py-1 text-primary" onClick={() => openEdit(p)}>Edit</button>
                  <button className="px-2 py-1 text-danger" onClick={() => void onDelete(p)}>Hapus</button>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td className="p-4 text-text-muted" colSpan={5}>Belum ada produk.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ComponentChildren }) {
  return <label className="block text-sm space-y-1"><span className="text-text-muted">{label}</span>{children}</label>;
}
