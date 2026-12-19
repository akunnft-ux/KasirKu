import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { Route, Switch, useLocation, Link } from 'wouter-preact';
import { APP_NAME, APP_VERSION } from '@/core/config';
import { openDb } from '@/core/db';
import { CashierPage } from '@/features/sales/CashierPage';
import { ProductsPage } from '@/features/products/ProductsPage';
import { HistoryPage } from '@/features/history/HistoryPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { SpikeHarness } from './SpikeHarness';

export function App() {
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        await openDb();
        setDbReady(true);
      } catch (e) {
        setDbError(e instanceof Error ? e.message : 'Gagal membuka DB');
      }
    })();
  }, []);

  if (dbError) {
    return <Center><p className="text-danger font-medium">DB error: {dbError}</p></Center>;
  }
  if (!dbReady) {
    return <Center><p className="text-text-muted">Membuka database...</p></Center>;
  }

  return (
    <div className="min-h-screen bg-bg text-text pb-20 md:pb-0 md:pl-20">
      <header className="sticky top-0 z-10 bg-surface border-b border-border px-4 py-3 flex items-center justify-between">
        <div>
          <div className="font-bold text-lg">{APP_NAME}</div>
          <div className="text-xs text-text-muted">v{APP_VERSION}</div>
        </div>
      </header>
      <main className="p-4 max-w-6xl mx-auto">
        <Switch>
          <Route path="/" component={CashierPage} />
          <Route path="/products" component={ProductsPage} />
          <Route path="/history" component={HistoryPage} />
          <Route path="/settings" component={SettingsPage} />
          <Route path="/dev/spike"><SpikeHarness /></Route>
          <Route><Center><p>Halaman tidak ditemukan</p></Center></Route>
        </Switch>
      </main>
      <Nav />
    </div>
  );
}

function Nav() {
  const [loc] = useLocation();
  const items = [
    { href: '/', label: 'Kasir' },
    { href: '/products', label: 'Produk' },
    { href: '/history', label: 'Riwayat' },
    { href: '/settings', label: 'Pengaturan' },
  ];
  return (
    <nav className="fixed bottom-0 left-0 right-0 md:top-0 md:bottom-0 md:right-auto md:w-20 bg-surface border-t md:border-t-0 md:border-r border-border flex md:flex-col justify-around md:justify-start md:pt-20 z-20">
      {items.map((it) => {
        const active = loc === it.href;
        return (
          <Link key={it.href} href={it.href} className={`flex-1 md:flex-none py-3 md:py-4 text-center text-sm ${active ? 'text-primary font-semibold' : 'text-text-muted'}`}>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Center({ children }: { children: ComponentChildren }) {
  return <div className="min-h-screen bg-bg text-text flex items-center justify-center p-6">{children}</div>;
}
