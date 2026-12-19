import { useEffect, useState } from 'preact/hooks';
import { getDb } from '@/core/db';
import { SettingsRepo } from '@/core/db/repos/settingsRepo';
import { APP_VERSION, SCHEMA_VERSION } from '@/core/config';
import { Link } from 'wouter-preact';

export function SettingsPage() {
  const [storeName, setStoreName] = useState('');
  const [prefix, setPrefix] = useState('TRX');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const repo = new SettingsRepo(getDb());
      setStoreName((await repo.get('store_name')) ?? 'Toko Saya');
      setPrefix((await repo.get('receipt_prefix')) ?? 'TRX');
    })();
  }, []);

  const save = async () => {
    const repo = new SettingsRepo(getDb());
    await repo.set('store_name', storeName.trim() || 'Toko Saya');
    await repo.set('receipt_prefix', prefix.trim() || 'TRX');
    setMsg('Tersimpan.');
    setTimeout(() => setMsg(null), 1500);
  };

  return (
    <div className="space-y-4 max-w-xl">
      <h1 className="text-xl font-bold">Pengaturan</h1>
      {msg && <div className="p-3 rounded border border-success text-success bg-surface">{msg}</div>}
      <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="font-semibold">Toko</h2>
        <label className="block text-sm space-y-1">
          <span className="text-text-muted">Nama toko</span>
          <input className="w-full min-h-[44px] px-3 rounded border border-border bg-bg" value={storeName} onInput={(e) => setStoreName((e.target as HTMLInputElement).value)} />
        </label>
        <label className="block text-sm space-y-1">
          <span className="text-text-muted">Prefix struk</span>
          <input className="w-full min-h-[44px] px-3 rounded border border-border bg-bg" value={prefix} onInput={(e) => setPrefix((e.target as HTMLInputElement).value)} />
        </label>
        <button className="min-h-[44px] px-4 rounded bg-primary text-on-primary font-medium" onClick={() => void save()}>Simpan</button>
      </div>

      <div className="rounded-lg border border-border bg-surface p-4 space-y-2 text-sm">
        <h2 className="font-semibold">Tentang</h2>
        <div>Versi aplikasi: <b>{APP_VERSION}</b></div>
        <div>Versi skema DB: <b>{SCHEMA_VERSION}</b></div>
        <div className="pt-2"><Link href="/dev/spike" className="text-primary underline">Buka halaman Spike (M0)</Link></div>
      </div>
    </div>
  );
}
