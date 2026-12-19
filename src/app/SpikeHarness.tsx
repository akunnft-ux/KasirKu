import { useEffect, useRef, useState } from 'preact/hooks';
import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import type { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { FilePicker } from '@capawesome/capacitor-file-picker';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { BarcodeScanner, BarcodeFormat } from '@capacitor-mlkit/barcode-scanning';

type Log = { ok: boolean; msg: string; at: string };

function now() {
  return new Date().toLocaleTimeString('id-ID');
}

export function SpikeHarness() {
  return (
    <section className="rounded-lg bg-surface shadow-1 border border-border p-5 space-y-4">
      <div>
        <h2 className="text-base font-semibold">Spike Harness (M0)</h2>
        <p className="text-sm text-text-muted">
          Jalankan di HP (APK) untuk verifikasi S1-S4. Hasil dicatat manual ke docs/DECISIONS.md.
        </p>
        <p className="text-xs text-text-muted mt-1">
          Platform: {Capacitor.getPlatform()} / native: {String(Capacitor.isNativePlatform())}
        </p>
      </div>
      <S1Sqlite />
      <S2Backup />
      <S3Camera />
      <S4Scan />
    </section>
  );
}

function useLogs() {
  const [logs, setLogs] = useState<Log[]>([]);
  const add = (ok: boolean, msg: string) =>
    setLogs((l) => [{ ok, msg, at: now() }, ...l].slice(0, 80));
  const clear = () => setLogs([]);
  return { logs, add, clear };
}

function LogBox({ logs }: { logs: Log[] }) {
  if (logs.length === 0) return <p className="text-xs text-text-muted">Belum ada log.</p>;
  return (
    <div className="bg-surface-2 border border-border rounded p-3 max-h-56 overflow-auto space-y-1">
      {logs.map((l, i) => (
        <div key={i} className={`text-xs ${l.ok ? 'text-success' : 'text-danger'}`}>
          [{l.at}] {l.ok ? 'OK' : 'FAIL'} — {l.msg}
        </div>
      ))}
    </div>
  );
}

function Btn(props: { onClick: () => void; children: string; kind?: 'primary' | 'ghost'; disabled?: boolean }) {
  const base =
    props.kind === 'ghost'
      ? 'min-h-[44px] px-3 rounded border border-border bg-surface text-text text-sm'
      : 'min-h-[44px] px-3 rounded bg-primary text-on-primary text-sm font-medium';
  const cls = `${base}${props.disabled ? ' opacity-50 pointer-events-none' : ''}`;
  return (
    <button type="button" className={cls} onClick={props.onClick} disabled={props.disabled}>
      {props.children}
    </button>
  );
}

function S1Sqlite() {
  const { logs, add, clear } = useLogs();
  const [running, setRunning] = useState(false);
  const runningRef = useRef(false);

  const run = async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    clear();
    const rid = Math.random().toString(16).slice(2, 6);
    const log = (ok: boolean, msg: string) => add(ok, `[#${rid}] ${msg}`);
    const dbName = 'spike_s1';
    const isNative = Capacitor.isNativePlatform();
    let sqlite: SQLiteConnection | null = null;
    let db: SQLiteDBConnection | null = null;
    try {
      if (!isNative) {
        log(false, 'S1 ditujukan untuk APK/native. Di browser, lewati atau gunakan test M1 (sql.js).');
        return;
      }
      sqlite = new SQLiteConnection(CapacitorSQLite);
      // bersihkan sisa run lama
      try { await sqlite.closeConnection(dbName, false); } catch { /* ignore */ }
      try { await CapacitorSQLite.deleteDatabase({ database: dbName }); } catch { /* ignore */ }

      db = await sqlite.createConnection(dbName, false, 'no-encryption', 1, false);
      await db.open();
      const d = db;
      log(true, 'DB dibuka');

      // foreign_keys
      await d.execute('PRAGMA foreign_keys = ON;');
      const fk = await d.query('PRAGMA foreign_keys;');
      const fkOn = (fk.values?.[0] as Record<string, unknown> | undefined)?.foreign_keys === 1;
      log(fkOn, `PRAGMA foreign_keys = ${String((fk.values?.[0] as Record<string, unknown> | undefined)?.foreign_keys)}`);

      // schema (reset bersih agar spike bisa dijalankan ulang)
      await d.execute(`
        DROP TABLE IF EXISTS movements;
        DROP TABLE IF EXISTS items;
        CREATE TABLE items (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          payload TEXT,
          qty INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE movements (
          id TEXT PRIMARY KEY,
          item_id TEXT NOT NULL REFERENCES items(id),
          delta INTEGER NOT NULL
        );
      `);
      log(true, 'Tabel dibuat (reset bersih)');

      // CRUD
      await d.run('INSERT INTO items (id,name,payload,qty) VALUES (?,?,?,?)', ['i1', 'Produk A', 'hello', 10]);
      const r1 = await d.query('SELECT * FROM items WHERE id=?', ['i1']);
      log((r1.values?.length ?? 0) === 1, `INSERT+SELECT ok (rows=${r1.values?.length ?? 0})`);

      await d.run('UPDATE items SET qty=? WHERE id=?', [7, 'i1']);
      const r2 = await d.query('SELECT qty FROM items WHERE id=?', ['i1']);
      log((r2.values?.[0] as { qty: number } | undefined)?.qty === 7, `UPDATE ok (qty=${(r2.values?.[0] as { qty: number } | undefined)?.qty})`);

      // base64 besar ~50KB
      const big = 'A'.repeat(50 * 1024);
      await d.run('UPDATE items SET payload=? WHERE id=?', [big, 'i1']);
      const r3 = await d.query('SELECT length(payload) as n FROM items WHERE id=?', ['i1']);
      const n = (r3.values?.[0] as { n: number } | undefined)?.n ?? 0;
      log(n === big.length, `Payload besar tersimpan (length=${n})`);

      const safeRollback = async () => {
        // Pola resmi docs: pakai API transaksi plugin (jangan campur dengan SQL BEGIN/ROLLBACK mentah).
        try {
          const active = await d.isTransactionActive();
          if (active.result) {
            await d.rollbackTransaction();
          }
        } catch {
          /* tidak ada transaksi aktif / sudah bersih */
        }
      };

      // transaksi rollback (pola resmi docs: beginTransaction + run/execute transaction=false)
      await safeRollback();
      try {
        await d.beginTransaction();
        const isActive = await d.isTransactionActive();
        if (!isActive.result) throw new Error('Transaksi tidak aktif setelah beginTransaction');
        await d.run('INSERT INTO items (id,name,qty) VALUES (?,?,?)', ['i2', 'Harus rollback', 1], false);
        await d.run('INSERT INTO movements (id,item_id,delta) VALUES (?,?,?)', ['m1', 'TIDAK_ADA', -1], false); // FK fail
        await d.commitTransaction();
        log(false, 'Rollback seharusnya terjadi tapi COMMIT lolos');
      } catch {
        await safeRollback();
        const r4 = await d.query("SELECT * FROM items WHERE id='i2'");
        log((r4.values?.length ?? 0) === 0, `Rollback OK (i2 tidak ada, rows=${r4.values?.length ?? 0})`);
      }

      // jumlah baris besar
      const N = 2000;
      await safeRollback();
      await d.beginTransaction();
      for (let i = 0; i < N; i++) {
        await d.run('INSERT INTO items (id,name,qty) VALUES (?,?,?)', [`bulk-${i}`, `Produk ${i}`, i], false);
      }
      await d.commitTransaction();
      const r5 = await d.query("SELECT COUNT(*) as c FROM items WHERE id LIKE 'bulk-%'");
      const c = Number((r5.values?.[0] as { c: number } | undefined)?.c ?? 0);
      log(c === N, `Insert ${N} baris OK (count=${c})`);

      // FK enforcement check
      let fkBlocked = false;
      try {
        await d.run('INSERT INTO movements (id,item_id,delta) VALUES (?,?,?)', ['m-bad', 'NOPE', 1]);
      } catch {
        fkBlocked = true;
      }
      log(fkBlocked, 'Foreign key enforcement aktif (insert invalid ditolak)');

      log(true, 'S1 selesai');
    } catch (e) {
      add(false, `[#${rid}] Error: ${errMsg(e)}`);
    } finally {
      try { await db?.close(); } catch { /* ignore */ }
      if (sqlite) { try { await sqlite.closeConnection(dbName, false); } catch { /* ignore */ } }
      runningRef.current = false;
      setRunning(false);
    }
  };

  return (
    <div className="border border-border rounded p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">S1 — SQLite Native</h3>
        <Btn onClick={() => void run()} disabled={running}>{running ? 'Running...' : 'Jalankan S1'}</Btn>
      </div>
      <LogBox logs={logs} />
    </div>
  );
}

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  try { return JSON.stringify(e); } catch { return 'unknown error'; }
}

function S2Backup() {
  const { logs, add, clear } = useLogs();
  const [running, setRunning] = useState(false);
  const busy = useRef(false);

  const runWrite = async () => {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    clear();
    try {
      const name = `kasirku-spike-${Date.now()}.txt`;
      const path = `KasirKu/Backup/${name}`;
      const content = `kasirku-spike-s2\ncreated=${new Date().toISOString()}\nrandom=${Math.random()}\n`;
      await Filesystem.writeFile({
        path,
        data: content,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      add(true, `Tulis file OK: Documents/${path}`);
      add(true, 'Sekarang: uninstall app, install ulang, lalu tekan "Pick file" untuk membuktikan file bisa dipilih.');
    } catch (e) {
      add(false, `Gagal tulis: ${errMsg(e)}`);
      add(false, 'Jika gagal: gunakan Share sheet / SAF sebagai fallback (PRD S2).');
    } finally {
      busy.current = false;
      setRunning(false);
    }
  };

  const runList = async () => {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    try {
      const res = await Filesystem.readdir({ path: 'KasirKu/Backup', directory: Directory.Documents });
      add(true, `List Documents/KasirKu/Backup: ${res.files.length} file`);
      for (const f of res.files.slice(0, 10)) {
        const name = typeof f === 'string' ? f : f.name;
        add(true, `- ${name}`);
      }
    } catch (e) {
      add(false, `Gagal list: ${errMsg(e)}`);
    } finally {
      busy.current = false;
      setRunning(false);
    }
  };

  const runPick = async () => {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    try {
      const result = await FilePicker.pickFiles({ limit: 1, readData: true });
      const file = result.files[0];
      if (!file) {
        add(false, 'Tidak ada file dipilih');
        return;
      }
      const size = file.size ?? (file.data ? Math.floor((file.data.length * 3) / 4) : 0);
      add(true, `Pick OK: name=${file.name} size=${size} mime=${file.mimeType ?? '-'}`);
      if (file.data) {
        const preview = atob(file.data).slice(0, 120);
        add(true, `Preview: ${preview}`);
      } else {
        add(true, 'Data tidak di-inline (ini OK); yang penting file bisa dipilih setelah reinstall.');
      }
    } catch (e) {
      add(false, `Pick gagal/batal: ${errMsg(e)}`);
    } finally {
      busy.current = false;
      setRunning(false);
    }
  };

  return (
    <div className="border border-border rounded p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="font-semibold">S2 — Backup File (Documents)</h3>
        <div className="flex gap-2 flex-wrap">
          <Btn onClick={() => void runWrite()} disabled={running}>{running ? '...' : 'Tulis file'}</Btn>
          <Btn onClick={() => void runList()} kind="ghost" disabled={running}>List</Btn>
          <Btn onClick={() => void runPick()} kind="ghost" disabled={running}>Pick file</Btn>
        </div>
      </div>
      <p className="text-xs text-text-muted">Uji manual: tulis file → uninstall → install ulang → Pick file (harus bisa baca).</p>
      <LogBox logs={logs} />
    </div>
  );
}

function S3Camera() {
  const { logs, add, clear } = useLogs();
  const [running, setRunning] = useState(false);
  const busy = useRef(false);
  const [preview, setPreview] = useState<string | null>(null);

  const run = async (source: CameraSource) => {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    clear();
    setPreview(null);
    try {
      const photo = await Camera.getPhoto({
        source,
        resultType: CameraResultType.DataUrl,
        quality: 90,
        allowEditing: false,
      });
      if (!photo.dataUrl) {
        add(false, 'Tidak ada data foto (batal/izin ditolak).');
        return;
      }
      add(true, `Foto diterima (format=${photo.format ?? '-'})`);
      const processed = await processToWebpSquare(photo.dataUrl, 360, 0.7);
      setPreview(processed.dataUrl);
      add(true, `Crop 1:1 + resize 360px OK (${processed.width}x${processed.height})`);
      add(true, `Ukuran WebP: ${Math.round(processed.bytes / 1024)} KB (target 15-40 KB)`);
      add(processed.bytes <= 80 * 1024, `Batas <= 80 KB: ${processed.bytes <= 80 * 1024 ? 'YA' : 'TIDAK'}`);
    } catch (e) {
      const msg = errMsg(e);
      if (msg.toLowerCase().includes('cancel')) {
        add(false, 'Batal (ditangani aman).');
      } else {
        add(false, `Gagal: ${msg}`);
        add(false, 'Jika izin kamera ditolak: cek pesan OS, buka pengaturan, atau coba galeri.');
      }
    } finally {
      busy.current = false;
      setRunning(false);
    }
  };

  return (
    <div className="border border-border rounded p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="font-semibold">S3 — Kamera/Galeri → WebP 360px</h3>
        <div className="flex gap-2 flex-wrap">
          <Btn onClick={() => void run(CameraSource.Camera)} disabled={running}>{running ? '...' : 'Kamera'}</Btn>
          <Btn onClick={() => void run(CameraSource.Photos)} kind="ghost" disabled={running}>Galeri</Btn>
        </div>
      </div>
      {preview && <img src={preview} alt="preview" className="w-32 h-32 rounded border border-border object-cover" />}
      <LogBox logs={logs} />
    </div>
  );
}

async function processToWebpSquare(
  dataUrl: string,
  size: number,
  quality: number,
): Promise<{ dataUrl: string; bytes: number; width: number; height: number }> {
  const img = await loadImage(dataUrl);
  const side = Math.min(img.width, img.height);
  const sx = Math.floor((img.width - side) / 2);
  const sy = Math.floor((img.height - side) / 2);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  // WebP fallback ke JPEG
  let out = canvas.toDataURL('image/webp', quality);
  let mime = 'image/webp';
  if (!out.startsWith('data:image/webp')) {
    out = canvas.toDataURL('image/jpeg', quality);
    mime = 'image/jpeg';
  }
  const base64 = out.split(',')[1] ?? '';
  const bytes = Math.floor((base64.length * 3) / 4);
  void mime;
  return { dataUrl: out, bytes, width: size, height: size };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar'));
    img.src = src;
  });
}

function S4Scan() {
  const { logs, add, clear } = useLogs();
  const [running, setRunning] = useState(false);
  const busy = useRef(false);
  const [wedge, setWedge] = useState('');
  const buffer = useRef<{ chars: string; last: number }>({ chars: '', last: 0 });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const nowMs = Date.now();
      const fast = nowMs - buffer.current.last < 50;
      buffer.current.last = nowMs;
      if (e.key === 'Enter') {
        if (buffer.current.chars.length >= 4) {
          const code = buffer.current.chars;
          buffer.current.chars = '';
          setWedge(code);
          // log via custom event-like state; keep simple
          const el = document.getElementById('wedge-last');
          if (el) el.textContent = code;
        } else {
          buffer.current.chars = '';
        }
        return;
      }
      if (e.key.length === 1) {
        if (!fast) buffer.current.chars = '';
        buffer.current.chars += e.key;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const runScan = async () => {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    clear();
    try {
      const supported = await BarcodeScanner.isSupported();
      add(supported.supported, `BarcodeScanner supported: ${String(supported.supported)}`);
      if (!supported.supported) {
        add(false, 'ML Kit tidak didukung di perangkat ini. Fallback: input manual / keyboard wedge.');
        return;
      }

      const perm = await BarcodeScanner.checkPermissions();
      add(true, `Permission camera: ${perm.camera}`);
      if (perm.camera !== 'granted') {
        const req = await BarcodeScanner.requestPermissions();
        add(req.camera === 'granted', `Request permission: ${req.camera}`);
        if (req.camera !== 'granted') {
          add(false, 'Izin kamera ditolak. Buka pengaturan OS untuk mengizinkan.');
          return;
        }
      }

      // install module check (Google Barcode Scanner module)
      try {
        const mod = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
        add(true, `Google Barcode Scanner module available: ${String(mod.available)}`);
        if (!mod.available) {
          add(true, 'Menginstall Google Barcode Scanner module...');
          await BarcodeScanner.installGoogleBarcodeScannerModule();
          add(true, 'Module install diminta/selesai.');
        }
      } catch (e) {
        add(false, `Module check/install: ${errMsg(e)} (lanjut coba scan)`);
      }

      const result = await BarcodeScanner.scan({
        formats: [
          BarcodeFormat.Ean13,
          BarcodeFormat.Ean8,
          BarcodeFormat.UpcA,
          BarcodeFormat.UpcE,
          BarcodeFormat.Code128,
          BarcodeFormat.QrCode,
        ],
      });
      const code = result.barcodes?.[0];
      if (code) {
        add(true, `Scan OK: ${code.rawValue ?? ''} (format=${code.format ?? '-'})`);
      } else {
        add(false, 'Tidak ada barcode terbaca.');
      }
    } catch (e) {
      add(false, `Scan gagal/batal: ${errMsg(e)}`);
    } finally {
      busy.current = false;
      setRunning(false);
    }
  };

  return (
    <div className="border border-border rounded p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="font-semibold">S4 — Scan Barcode (ML Kit + Wedge)</h3>
        <Btn onClick={() => void runScan()} disabled={running}>{running ? '...' : 'Scan kamera'}</Btn>
      </div>
      <div className="text-sm">
        <span className="text-text-muted">Keyboard wedge terakhir: </span>
        <span id="wedge-last" className="font-semibold">{wedge || '-'}</span>
      </div>
      <p className="text-xs text-text-muted">
        Tes wedge: fokuskan halaman ini lalu scan dengan scanner USB/Bluetooth (mode keyboard). Barcode harus muncul di atas.
      </p>
      <LogBox logs={logs} />
    </div>
  );
}
