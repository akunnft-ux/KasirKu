import { useEffect, useState } from 'preact/hooks';
import { APP_NAME, APP_VERSION } from '@/core/config';
import { t } from '@/core/i18n/id';
import { openDb } from '@/core/db';
import { SpikeHarness } from './SpikeHarness';

type ThemeMode = 'light' | 'dark';

function getInitialTheme(): ThemeMode {
  const saved = localStorage.getItem('kasirku.theme');
  if (saved === 'dark' || saved === 'light') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [now, setNow] = useState(() => new Date().toLocaleString('id-ID'));
  const [dbStatus, setDbStatus] = useState<{ ok: boolean; msg: string }>({ ok: false, msg: 'membuka...' });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('kasirku.theme', theme);
  }, [theme]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date().toLocaleString('id-ID')), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        await openDb();
        setDbStatus({ ok: true, msg: 'terbuka + migrasi OK' });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'gagal membuka DB';
        setDbStatus({ ok: false, msg });
      }
    })();
  }, []);

  return (
    <main className="min-h-screen bg-bg text-text p-4 md:p-8">
      <div className="mx-auto max-w-2xl space-y-4">
        <header className="rounded-lg bg-surface shadow-1 border border-border p-5">
          <p className="text-sm text-text-muted">{t('app.testPage')}</p>
          <h1 className="text-2xl font-bold mt-1">{APP_NAME}</h1>
          <p className="text-text-muted mt-1">
            {t('app.version')}: <span className="font-semibold text-text">{APP_VERSION}</span>
          </p>
          <p className="text-sm text-text-muted mt-2">{now}</p>
        </header>

        <section className="rounded-lg bg-surface shadow-1 border border-border p-5 space-y-3">
          <h2 className="text-base font-semibold">{t('app.status')}</h2>
          <StatusRow label={t('app.webLoaded')} ok />
          <StatusRow label={t('app.themeToken')} ok />
          <StatusRow label="Capacitor shell" ok={isCapacitor()} note={isCapacitor() ? 'native' : 'browser dev'} />
          <StatusRow label="Database (M1)" ok={dbStatus.ok} note={dbStatus.msg} />
          <div className="pt-2">
            <button
              type="button"
              className="min-h-[48px] px-4 rounded bg-primary text-on-primary font-medium hover:bg-primary-hover"
              onClick={() => setTheme((v) => (v === 'dark' ? 'light' : 'dark'))}
            >
              {t('app.toggleTheme')} ({theme})
            </button>
          </div>
        </section>

        <section className="rounded-lg bg-surface shadow-1 border border-border p-5 space-y-3">
          <h2 className="text-base font-semibold">{t('app.spikeTitle')}</h2>
          <p className="text-sm text-text-muted">{t('app.spikeDesc')}</p>
          <ul className="space-y-2 text-sm">
            <li className="p-3 rounded bg-surface-2 border border-border"><b>S1</b> — SQLite native: CRUD, transaksi rollback, foreign_keys, base64 besar.</li>
            <li className="p-3 rounded bg-surface-2 border border-border"><b>S2</b> — Backup ke Documents bertahan setelah uninstall; restore via file picker.</li>
            <li className="p-3 rounded bg-surface-2 border border-border"><b>S3</b> — Kamera/galeri → crop 1:1 → WebP 360px.</li>
            <li className="p-3 rounded bg-surface-2 border border-border"><b>S4</b> — ML Kit scan EAN-13 + deteksi keyboard-wedge.</li>
          </ul>
          <p className="text-xs text-text-muted">{t('app.spikeNote')}</p>
        </section>

        <SpikeHarness />

        <footer className="text-xs text-text-muted text-center py-4">
          {APP_NAME} • M0 scaffold • {t('app.offlineReady')}
        </footer>
      </div>
    </main>
  );
}

function StatusRow({ label, ok, note }: { label: string; ok: boolean; note?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-b border-border last:border-b-0">
      <span className="text-sm">{label}</span>
      <span className={`text-sm font-medium ${ok ? 'text-success' : 'text-danger'}`}>
        {ok ? 'OK' : 'GAGAL'}{note ? ` (${note})` : ''}
      </span>
    </div>
  );
}

function isCapacitor(): boolean {
  const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  return typeof w.Capacitor?.isNativePlatform === 'function' && w.Capacitor.isNativePlatform();
}
