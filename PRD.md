# PRD: KasirKu, Aplikasi Kasir (POS) Android Offline-First

> **Dokumen ini adalah sumber kebenaran untuk AI agent (OpenCode).**
> Baca seluruhnya sebelum menulis kode. Kerjakan per milestone (Bagian 16), satu milestone per sesi.
> Jika asumsi agent bertentangan dengan dokumen ini, dokumen ini menang.
> Jika ada hal yang tidak tercakup, ambil keputusan paling sederhana yang konsisten dengan prinsip di Bagian 1, lalu catat di `docs/DECISIONS.md` (tanggal, keputusan, alasan).

---

## 0. Ringkasan

| Item | Isi |
|---|---|
| Produk | Aplikasi kasir (Point of Sale) Android, gaya minimarket (scan barcode, struk, stok, laporan) |
| Pengguna | Pemilik/kasir toko kecil-menengah di Indonesia |
| Perangkat | **Satu** HP atau tablet Android per toko (multi-perangkat = Tahap 4, tapi arsitektur disiapkan) |
| Mode | **Offline penuh.** Tidak butuh internet untuk fungsi inti |
| Data | SQLite lokal + backup/restore yang tahan uninstall |
| Bahasa UI | Indonesia. Mata uang Rupiah (IDR). Zona waktu mengikuti perangkat (default Asia/Jakarta) |
| Nama kerja | KasirKu (nama tampilan boleh diganti; **appId tidak boleh diganti** setelah rilis pertama) |
| Pengembang | Satu orang non-programmer, vibe coding via OpenCode. Laptop **tanpa Android SDK**. Build hanya di GitHub Actions |

### Tujuan
1. Kasir **cepat**: scan atau cari, ketuk, bayar, selesai dalam hitungan detik.
2. Data **tidak boleh hilang**: crash, uninstall, atau ganti HP tetap bisa dipulihkan dari backup.
3. Kode **rapi, modular, mudah diubah**: menambah fitur tidak berarti membongkar fitur lain.
4. Tampilan **modern dan bersih**, nyaman dipakai berjam-jam.

### Non-goals (jangan dikerjakan di MVP)
Sinkron multi-perangkat, toko online, payment gateway, loyalty/poin, qty desimal (kg/liter), iOS, pajak kompleks, multi-cabang.

### Parameter yang ditentukan pemilik sebelum M0 (agent memakai default ini jika tidak diubah)

| Parameter | Default | Catatan |
|---|---|---|
| `appId` | `id.kasirku.pos` | **Permanen.** Mengubahnya = Android menganggap aplikasi lain, update tidak bisa menimpa |
| Nama aplikasi | `KasirKu` | Boleh diganti kapan saja |
| Panjang PIN | 4-6 digit | |
| Kertas printer (Tahap 2) | 58 mm | 80 mm didukung via setting |
| Kategori contoh | Makanan, Minuman, Rokok, Sembako, Kebersihan, Lainnya | Ditawarkan saat setup awal, opsional |

---

## 1. Prinsip dan keputusan arsitektur

| ID | Keputusan | Alasan |
|---|---|---|
| A1 | **Offline-first.** SQLite lokal adalah satu-satunya sumber data | Toko tidak boleh berhenti karena internet mati |
| A2 | **Capacitor + Preact + TypeScript** | APK kecil, build mudah di Actions, AI sangat mahir menulis web UI |
| A3 | **Layering ketat:** `UI → Service → Repository → DbDriver` | Logika bisnis tidak bercampur dengan tampilan maupun SQL |
| A4 | **Fitur modular** di `src/features/*`, didaftarkan lewat registry | Tambah fitur = tambah folder, bukan edit banyak file |
| A5 | **Uang = integer Rupiah.** Dilarang float untuk uang | Hindari bug pembulatan |
| A6 | **ID = ULID (TEXT)** + kolom `created_at`, `updated_at`, `deleted_at` di tabel master | Siap sinkron nanti, urut waktu, tanpa bentrok antar perangkat |
| A7 | **Migrasi append-only** + snapshot otomatis sebelum migrasi | Update aplikasi tidak boleh merusak data |
| A8 | **Backup logis** (JSON Lines + gzip), bukan salin file `.db` | Tidak bergantung lokasi file DB internal plugin, bisa dimigrasi antar versi skema |
| A9 | **Semua hardware lewat adapter (interface):** kamera, scanner, printer, file, share | Mudah diganti, mudah di-mock saat dev di browser |
| A10 | **Semua teks UI di satu file i18n**, semua angka konfigurasi di `config/` atau tabel `settings` | Tidak ada string/angka ajaib tersebar |
| A11 | **Transaksi immutable.** Nama dan harga produk di-snapshot ke `sale_items`. Pembatalan = `void`, bukan hapus | Laporan lama tidak berubah saat harga berubah |
| A12 | **Event bus internal bertipe** (`sale.completed`, dst.) | Fitur lain (backup otomatis, laporan) bereaksi tanpa saling impor |
| A13 | **Tidak ada dependency tanpa alasan.** Target APK release < 8 MB | Ringan dan mudah dirawat |
| A14 | **Hak akses dicek di Service**, bukan hanya disembunyikan di UI | UI bisa berubah, aturan tidak boleh bocor |

---

## 2. Ruang lingkup per fase

| Fitur | MVP (v1.0) | Tahap 2 | Tahap 3 | Tahap 4 |
|---|:-:|:-:|:-:|:-:|
| Setup awal toko, PIN owner | ✅ | | | |
| Produk (CRUD), kategori, **foto produk**, barcode | ✅ | | | |
| Scan kamera + scanner USB/Bluetooth (keyboard wedge) | ✅ | | | |
| Keranjang, bayar tunai, kembalian, struk (preview + bagikan teks) | ✅ | | | |
| Riwayat transaksi, detail, void | ✅ | | | |
| Penyesuaian stok manual + riwayat mutasi stok | ✅ | | | |
| Backup/restore, backup otomatis, snapshot sebelum migrasi | ✅ | | | |
| Tema terang/gelap, layout HP + tablet | ✅ | | | |
| Cetak struk Bluetooth ESC/POS (58/80 mm) | | ✅ | | |
| Stok masuk (pembelian), stok opname massal | | ✅ | | |
| Shift kasir (buka/tutup kas, selisih), kas masuk/keluar | | ✅ | | |
| Laporan harian/mingguan/bulanan, produk terlaris, stok menipis | | ✅ | | |
| Tahan transaksi (hold cart) | | ✅ | | |
| Enkripsi file backup (passphrase) | | ✅ | | |
| Multi-user (owner/manager/kasir) + hak akses | | | ✅ | |
| Diskon (item/total, persen/nominal), promo sederhana | | | ✅ | |
| Pembayaran QRIS/transfer/debit (pencatatan manual), split payment | | | ✅ | |
| Pelanggan + piutang (hutang) | | | ✅ | |
| Satuan bertingkat + harga grosir | | | ✅ | |
| Export Excel/CSV, pajak PPN | | | ✅ | |
| Sinkron cloud, multi-perangkat | | | | ✅ |

**Aturan scope:** Fitur di luar kolom MVP **tidak diimplementasikan** pada milestone MVP. Tetapi skema dan interface MVP harus sudah memberi titik sambung (extension point) yang ditandai di dokumen ini.

---

## 3. Tech stack

Gunakan versi **stabil terbaru** saat scaffold, lalu kunci dengan `package-lock.json`. Cek versi JDK yang dipersyaratkan Capacitor yang terpasang (Capacitor 6 membutuhkan JDK 17, Capacitor 7 membutuhkan JDK 21) dan samakan di workflow.

| Lapisan | Pilihan |
|---|---|
| Shell native | `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` |
| Build web | Vite + `@preact/preset-vite`, TypeScript `strict` |
| UI | Preact, `@preact/signals` (state), `wouter-preact` (router, mode hash) |
| Styling | Tailwind CSS dengan **design tokens via CSS variables** (Bagian 10) |
| Ikon, font | `lucide-preact`, `@fontsource-variable/inter` (di-bundle, jalan offline) |
| Database | `@capacitor-community/sqlite` (native). Dev di browser: `jeep-sqlite` + `sql.js` |
| Validasi | `zod` |
| ID | `ulidx` |
| Kamera/galeri | `@capacitor/camera` |
| Scan barcode | `@capacitor-mlkit/barcode-scanning` |
| File | `@capacitor/filesystem`, `@capawesome/capacitor-file-picker` |
| Bagikan | `@capacitor/share` |
| Sistem | `@capacitor/app`, `status-bar`, `splash-screen`, `haptics`, `keyboard` |
| Test | `vitest`, `@testing-library/preact`, `sql.js` (driver DB in-memory untuk test) |
| Kualitas | ESLint (+ `@typescript-eslint`), Prettier |

**Dilarang:** moment/dayjs, lodash, jQuery, UI kit besar (MUI, Ant, dsb.), library chart besar, state manager tambahan, ORM. Grafik sederhana digambar dengan SVG buatan sendiri (Tahap 2).

---

## 4. Struktur repo dan aturan arsitektur

```
kasirku/
├── PRD.md
├── AGENTS.md                      # salinan Bagian 18 (dibuat agent di M0)
├── docs/
│   ├── DECISIONS.md               # log keputusan
│   └── MANUAL-QA.md               # checklist uji manual di HP (Bagian 13)
├── package.json
├── capacitor.config.ts
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── .eslintrc.cjs / .prettierrc
├── index.html
├── public/                        # wasm sql.js (dev), ikon
├── android/                       # DI-COMMIT ke repo (hasil `npx cap add android`, lalu dikustom)
├── .github/workflows/
│   ├── ci.yml                     # lint + typecheck + test (PR dan push)
│   └── build-apk.yml              # build APK release bertanda tangan
├── src/
│   ├── main.tsx
│   ├── app/
│   │   ├── App.tsx                # shell: provider, router, error boundary
│   │   ├── container.ts           # wiring dependency (driver, repos, services)
│   │   └── registry.ts            # daftar FeatureModule
│   ├── core/
│   │   ├── db/
│   │   │   ├── driver.ts          # interface DbDriver, SqlExecutor
│   │   │   ├── capacitor-driver.ts
│   │   │   ├── web-driver.ts      # dev browser (jeep-sqlite)
│   │   │   ├── migrator.ts
│   │   │   └── migrations/        # 001-init.ts, 002-....ts (append-only)
│   │   ├── platform/              # adapter hardware (interface + impl native + impl web/mock)
│   │   │   ├── camera.ts  scanner.ts  files.ts  share.ts  printer.ts  app-lifecycle.ts
│   │   ├── events.ts              # typed event bus
│   │   ├── errors.ts              # AppError + kode error
│   │   ├── logger.ts              # ring buffer + file log
│   │   ├── permissions.ts         # matriks peran → izin
│   │   ├── config.ts              # konstanta (batas, default)
│   │   ├── i18n/id.ts             # SEMUA teks UI
│   │   └── utils/                 # money.ts date.ts id.ts barcode.ts image.ts
│   ├── features/
│   │   ├── products/              # types, schema(zod), repository, service, store, components/, pages/, index.ts
│   │   ├── categories/
│   │   ├── sales/                 # cart store, pricing, sale-service, payment, pages/ (pos, pay, success)
│   │   ├── receipts/              # ReceiptDocument + renderer (html, text, escpos)
│   │   ├── history/               # riwayat + void
│   │   ├── inventory/             # mutasi & penyesuaian stok
│   │   ├── backup/                # export/import, scheduler, UI
│   │   ├── settings/              # profil toko, keamanan, tampilan
│   │   ├── auth/                  # PIN, lock screen, sesi
│   │   └── dev-tools/             # seed data (hanya build DEV)
│   ├── ui/                        # design system (Bagian 10), tanpa logika bisnis
│   └── styles/                    # tokens.css, base.css
└── tests/                         # test lintas fitur (restore roundtrip, migrator)
```

### Aturan dependensi (WAJIB, ditegakkan ESLint `no-restricted-imports`)

1. `ui/` tidak boleh mengimpor dari `features/`, `core/db`, atau `core/platform`.
2. `features/X` boleh mengimpor `core/*` dan `ui/*`. **Dilarang** mengimpor isi internal `features/Y`. Lintas fitur hanya lewat `features/Y/index.ts` (API publik) atau event bus.
3. Komponen/halaman **tidak boleh** memanggil SQL atau plugin Capacitor langsung. Mereka memanggil **service** (via container/hook).
4. **Service** berisi aturan bisnis, validasi (zod), cek izin, dan mengelola transaksi. **Repository** hanya SQL dan pemetaan baris ↔ objek, tanpa aturan bisnis.
5. Semua akses plugin Capacitor hanya di `core/platform/*` dan `core/db/capacitor-driver.ts`.
6. Satu file maksimal sekitar 300 baris. Satu komponen satu tanggung jawab. Fungsi murni diutamakan agar mudah di-test.
7. Nama file `kebab-case.ts`, tipe/komponen `PascalCase`, fungsi/variabel `camelCase`, tabel/kolom SQL `snake_case`. Export bernama (named export), kecuali halaman lazy-load.
8. Tidak ada `any`. Tidak ada `// @ts-ignore` tanpa komentar alasan.

### FeatureModule (cara menambah fitur)

```ts
// src/app/registry.ts
export interface FeatureModule {
  id: string;
  routes: RouteDef[];                       // { path, component, permission? }
  nav?: { label: string; icon: IconName; path: string; order: number; permission?: Permission };
  settingsSections?: SettingsSectionDef[];  // menu muncul di Pengaturan
  onInit?: (ctx: AppContext) => void | Promise<void>; // subscribe event, dsb.
}
```

Menambah fitur baru = buat `features/<nama>/`, export `FeatureModule`, tambahkan satu baris di `registry.ts`, tambah migrasi bila perlu. Tidak ada file lain yang boleh perlu diedit selain `i18n/id.ts` dan `permissions.ts`.

---

## 5. Lingkungan dev, build, dan penandatanganan

### 5.1 Dev di laptop (tanpa Android SDK)

- `npm run dev` menjalankan app **di browser** (Vite). Mode ini memakai `web-driver.ts` (jeep-sqlite, data di IndexedDB) dan implementasi mock untuk `platform/*` (kamera → file input, scanner → input manual, printer → console). Dengan ini 90% pengembangan bisa diuji di laptop.
- `npx cap add android` **tidak membutuhkan Android SDK** (hanya Node). Jalankan sekali di M0, lalu **commit folder `android/`** supaya kustomisasi (manifest, gradle, ikon) permanen. Workflow **tidak** menjalankan `cap add`, hanya `cap sync`.
- Skrip `npm`: `dev`, `build`, `typecheck`, `lint`, `test`, `test:watch`, `format`, `cap:sync`.

### 5.2 Konfigurasi Android (di folder `android/`, dikerjakan agent di M0)

- `capacitor.config.ts`: `appId` dan `appName` sesuai parameter, `webDir: 'dist'`, `server.androidScheme: 'https'`, tanpa `server.url`.
- `AndroidManifest.xml`:
  - `android:allowBackup="false"` (pemulihan data sepenuhnya lewat fitur backup aplikasi agar perilakunya deterministik, bukan restore otomatis Google yang tidak terduga).
  - `android:usesCleartextTraffic="false"`, `android:windowSoftInputMode="adjustResize"`.
  - Izin: `CAMERA`. Tahap 2: `BLUETOOTH_CONNECT`, `BLUETOOTH_SCAN` (API 31+), `BLUETOOTH` dan `BLUETOOTH_ADMIN` dengan `maxSdkVersion="30"`. Penulisan ke folder Documents di API ≤ 29: `WRITE_EXTERNAL_STORAGE` dengan `maxSdkVersion="29"`.
  - `webContentsDebugging` hanya aktif di build debug.
- Ikon adaptif dan splash dibuat dengan `@capacitor/assets` dari satu file sumber `assets/icon.png` dan `assets/splash.png`.
- `android/app/build.gradle`: versi dan signing diambil dari environment variable (agar sama persis antara lokal dan CI):

```gradle
def keystorePath = System.getenv("KEYSTORE_PATH")

android {
    defaultConfig {
        versionCode (System.getenv("VERSION_CODE") ?: "1").toInteger()
        versionName System.getenv("VERSION_NAME") ?: "0.0.0-dev"
    }
    signingConfigs {
        release {
            if (keystorePath) {
                storeFile file(keystorePath)
                storePassword System.getenv("KEYSTORE_PASSWORD")
                keyAlias System.getenv("KEY_ALIAS")
                keyPassword System.getenv("KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            minifyEnabled false   // aplikasi WebView; menjaga kompatibilitas plugin
            if (keystorePath) { signingConfig signingConfigs.release }
        }
    }
}
```

### 5.3 Keystore (SATU KALI, WAJIB sebelum APK pertama dibagikan)

**Mengapa penting:** Android hanya mengizinkan update jika tanda tangan APK sama. Debug key di GitHub Actions berbeda tiap run, sehingga update harus uninstall dulu dan data lokal ikut terhapus. Karena itu **selalu pakai satu keystore tetap**, bahkan untuk pemakaian pribadi.

Langkah (dikerjakan pemilik, bukan agent):

```bash
sudo apt install openjdk-17-jre-headless          # hanya untuk keytool, kecil
keytool -genkeypair -v -keystore kasirku-release.jks -alias kasirku \
        -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 kasirku-release.jks > keystore.b64     # isi file ini → secret
```

GitHub → Settings → Secrets and variables → Actions, buat 4 secret:
`KEYSTORE_BASE64` (isi `keystore.b64`), `KEYSTORE_PASSWORD`, `KEY_ALIAS` (`kasirku`), `KEY_PASSWORD`.

**Simpan file `.jks` dan kedua password di minimal 2 tempat aman di luar repo** (password manager, flashdisk, cloud pribadi). Jangan pernah commit `.jks`. Tambahkan `*.jks`, `*.b64`, `*.keystore` ke `.gitignore`. Repo sebaiknya **private**.

### 5.4 Workflow `build-apk.yml`

```yaml
name: Build APK
on:
  push:
    branches: [main]
    tags: ['v*']
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17          # samakan dengan syarat versi Capacitor (7 → 21)

      - uses: gradle/actions/setup-gradle@v4

      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      - run: npm run build
      - run: npx cap sync android

      - name: Meta versi
        id: meta
        run: |
          echo "version=$(node -p "require('./package.json').version")" >> "$GITHUB_OUTPUT"
          echo "code=$(( $(date +%s) / 60 ))" >> "$GITHUB_OUTPUT"   # monoton naik, tidak reset

      - name: Decode keystore
        run: echo "${{ secrets.KEYSTORE_BASE64 }}" | base64 -d > "$RUNNER_TEMP/release.jks"

      - name: Build release APK
        working-directory: android
        env:
          KEYSTORE_PATH: ${{ runner.temp }}/release.jks
          KEYSTORE_PASSWORD: ${{ secrets.KEYSTORE_PASSWORD }}
          KEY_ALIAS: ${{ secrets.KEY_ALIAS }}
          KEY_PASSWORD: ${{ secrets.KEY_PASSWORD }}
          VERSION_NAME: ${{ steps.meta.outputs.version }}
          VERSION_CODE: ${{ steps.meta.outputs.code }}
        run: ./gradlew assembleRelease --no-daemon

      - name: Rename APK
        run: |
          mkdir -p out
          cp android/app/build/outputs/apk/release/app-release.apk \
             "out/kasirku-v${{ steps.meta.outputs.version }}.apk"

      - uses: actions/upload-artifact@v4
        with:
          name: kasirku-apk
          path: out/*.apk

      - name: GitHub Release (hanya saat tag vX.Y.Z)
        if: startsWith(github.ref, 'refs/tags/v')
        uses: softprops/action-gh-release@v2
        with:
          files: out/*.apk
```

`ci.yml`: jalankan `lint`, `typecheck`, `test` pada setiap pull request dan push. Build APK **tidak** berjalan jika CI gagal.

**Cara rilis:** naikkan `version` di `package.json` → commit → `git tag v1.0.0 && git push --tags` → APK muncul di halaman Releases, bisa diunduh langsung dari HP.

---
## 6. Data layer

### 6.1 Konvensi tabel
- Primary key `id TEXT` berisi ULID. Dibuat di aplikasi, bukan autoincrement.
- Waktu: `INTEGER` epoch **milidetik UTC**. Tampilan dikonversi ke zona waktu perangkat.
- Uang: `INTEGER` Rupiah. Boolean: `INTEGER` 0/1.
- Tabel master (`users`, `categories`, `products`) punya `created_at`, `updated_at`, `deleted_at` (soft delete). Tabel transaksi bersifat append-only.
- **Jangan** memakai `CHECK (kolom IN (...))` untuk enum yang akan bertambah (SQLite tidak bisa mengubah CHECK tanpa membangun ulang tabel). Validasi enum di kode dengan zod. `CHECK` hanya untuk invarian numerik (`>= 0`, `> 0`).
- Setiap koneksi wajib menjalankan `PRAGMA foreign_keys = ON;` saat dibuka.
- Perubahan skema selalu lewat migrasi baru (`ALTER TABLE ... ADD COLUMN`, `CREATE TABLE`, `CREATE INDEX`). Migrasi lama **tidak pernah diedit** setelah dirilis.

### 6.2 Skema migrasi `001-init`

```sql
CREATE TABLE settings (
  key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL
);

CREATE TABLE counters (
  key TEXT PRIMARY KEY, value INTEGER NOT NULL
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,                 -- 'owner' | 'manager' | 'cashier' (validasi di kode)
  pin_hash TEXT, pin_salt TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER
);

CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER
);
CREATE UNIQUE INDEX ux_categories_name ON categories(name COLLATE NOCASE) WHERE deleted_at IS NULL;

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  barcode TEXT,
  sku TEXT,
  name TEXT NOT NULL,
  category_id TEXT REFERENCES categories(id),
  unit TEXT NOT NULL DEFAULT 'pcs',
  cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  sell_price INTEGER NOT NULL CHECK (sell_price >= 0),
  track_stock INTEGER NOT NULL DEFAULT 1,
  stock_qty INTEGER NOT NULL DEFAULT 0,        -- cache; lihat invarian stok
  min_stock INTEGER NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER
);
CREATE UNIQUE INDEX ux_products_barcode ON products(barcode)
  WHERE barcode IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX ix_products_name ON products(name COLLATE NOCASE);
CREATE INDEX ix_products_category ON products(category_id);

-- Foto dipisah dari products agar query daftar tidak menyentuh data besar.
-- Disimpan sebagai base64 TEXT (bukan BLOB) untuk menghindari keanehan penanganan BLOB di plugin.
-- Akses HANYA lewat ProductPhotoRepository sehingga format bisa diganti tanpa menyentuh fitur lain.
CREATE TABLE product_photos (
  product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  width INTEGER NOT NULL, height INTEGER NOT NULL,
  data_b64 TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE stock_movements (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  type TEXT NOT NULL,        -- opening|sale|sale_void|adjustment (MVP); purchase|opname|return|waste (nanti)
  qty_delta INTEGER NOT NULL,
  qty_after INTEGER NOT NULL,
  ref_type TEXT, ref_id TEXT, note TEXT,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL
);
CREATE INDEX ix_stock_mov_product ON stock_movements(product_id, created_at);

CREATE TABLE sales (
  id TEXT PRIMARY KEY,
  receipt_no TEXT NOT NULL UNIQUE,
  cashier_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'completed',      -- 'completed' | 'void'
  subtotal INTEGER NOT NULL,
  discount_total INTEGER NOT NULL DEFAULT 0,
  tax_total INTEGER NOT NULL DEFAULT 0,
  rounding INTEGER NOT NULL DEFAULT 0,
  grand_total INTEGER NOT NULL,
  tendered_total INTEGER NOT NULL,
  change_total INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  sold_at INTEGER NOT NULL,
  voided_at INTEGER, voided_by TEXT REFERENCES users(id), void_reason TEXT,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX ix_sales_sold_at ON sales(sold_at);

CREATE TABLE sale_items (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL REFERENCES sales(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,                    -- snapshot
  barcode TEXT,                                  -- snapshot
  unit TEXT NOT NULL,                            -- snapshot
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
  cost_price INTEGER NOT NULL DEFAULT 0,         -- snapshot, untuk laporan laba
  discount_amount INTEGER NOT NULL DEFAULT 0,
  line_total INTEGER NOT NULL,
  position INTEGER NOT NULL
);
CREATE INDEX ix_sale_items_sale ON sale_items(sale_id);
CREATE INDEX ix_sale_items_product ON sale_items(product_id);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL REFERENCES sales(id),
  method TEXT NOT NULL,                          -- 'cash' (MVP); 'qris'|'transfer'|'debit'|'other' nanti
  amount INTEGER NOT NULL CHECK (amount >= 0),   -- nilai yang dibebankan ke tagihan
  tendered INTEGER NOT NULL CHECK (tendered >= 0), -- uang yang diterima (tunai); non-tunai = amount
  reference TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX ix_payments_sale ON payments(sale_id);
```

**Titik sambung untuk fase berikutnya (jangan dibuat sekarang):** `sales.shift_id`, `sales.customer_id`, tabel `shifts`, `cash_movements`, `customers`, `receivables`, `product_units`, `product_prices`, `held_carts` akan ditambahkan lewat migrasi baru dengan `ALTER TABLE ... ADD COLUMN` (nullable) atau tabel baru. Karena itu kolom `payments.method`, `stock_movements.type`, dan `users.role` sengaja tanpa `CHECK`.

### 6.3 Invarian data (harus dijaga dan di-test)

1. `products.stock_qty = SUM(stock_movements.qty_delta)` per produk (untuk produk `track_stock = 1`). Selalu diubah **dalam transaksi yang sama** dengan insert mutasi. Sediakan fungsi `InventoryService.verifyStock()` dan `repairStock()` (dipakai di menu Pengaturan > Perawatan Data).
2. `SUM(payments.amount) = sales.grand_total`; `sales.tendered_total = SUM(payments.tendered)`; `sales.change_total = tendered_total - grand_total >= 0`.
3. `sales.grand_total = subtotal - discount_total + tax_total + rounding`; `subtotal = SUM(sale_items.line_total)`.
4. Baris `sales`, `sale_items`, `payments` **tidak pernah dihapus atau diubah** kecuali kolom void pada `sales`.
5. `receipt_no` unik dan tidak pernah dipakai ulang.

### 6.4 DbDriver dan transaksi

```ts
// core/db/driver.ts
export type SqlValue = string | number | null;

export interface SqlExecutor {
  query<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): Promise<T[]>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
}

export interface DbDriver extends SqlExecutor {
  open(): Promise<void>;
  close(): Promise<void>;
  /** Eksklusif, serial. Commit jika fn selesai, rollback otomatis jika throw. */
  transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T>;
}
```

- Implementasi native memakai API transaksi plugin (`beginTransaction`/`commitTransaction`/`rollbackTransaction`) dan **antrean promise (mutex)** agar dua operasi async tidak menyisip di tengah transaksi pada satu koneksi.
- Repository menerima `SqlExecutor` lewat constructor, sehingga repository yang sama bisa dipakai di dalam maupun di luar transaksi:

```ts
// pola
const repos = (x: SqlExecutor) => ({
  products: new ProductRepository(x),
  stock: new StockMovementRepository(x),
  sales: new SaleRepository(x),
});
await db.transaction(async (tx) => { const r = repos(tx); /* ... */ });
```

- Tersedia implementasi `SqlJsDriver` (in-memory) khusus test, dengan interface identik. Seluruh test service berjalan di atasnya tanpa perangkat.

### 6.5 Migrator
- Tabel `schema_migrations(version, name, applied_at)` dibuat oleh migrator sendiri.
- Format: `export const migration002: Migration = { version: 2, name: 'add-shifts', up: async (tx) => { await tx.run('...'); } }`.
- Daftar migrasi diurutkan, tidak boleh ada nomor bolong atau ganda (di-test).
- Saat startup: jika ada migrasi tertunda → **buat snapshot backup otomatis** ke `Directory.Data/pre-migration/` (simpan 3 terakhir) → jalankan tiap migrasi dalam transaksi sendiri → jika gagal, rollback migrasi itu, tampilkan layar error dengan tombol "Kirim log" dan "Pulihkan dari snapshot". Aplikasi **tidak boleh** lanjut dengan skema setengah jadi.
- Jika versi skema DB **lebih baru** dari yang dikenal aplikasi (downgrade), tampilkan pesan dan tolak membuka data (cegah kerusakan).
- Migrator menyediakan `migrateTo(version)` (dipakai restore, Bagian 9).

---

## 7. Aturan bisnis (domain rules)

### 7.1 Uang dan pembulatan
- `core/utils/money.ts` (fungsi murni + test): `formatRupiah(1250000) → "Rp 1.250.000"`, `parseRupiah("1.250.000") → 1250000`, `roundToStep(amount, step)`.
- Setting `cash_rounding` (0, 50, 100, 500; default **0**). Jika > 0 dan pembayaran murni tunai: `rounding = roundToStep(grand_before, step) - grand_before` (pembulatan ke terdekat; selisih disimpan di `sales.rounding`, bisa negatif).

### 7.2 Harga
- `PricingService.resolveUnitPrice(product, qty, ctx)` mengembalikan harga satuan. **MVP: selalu `product.sell_price`.** Seluruh kode penjualan wajib lewat fungsi ini (bukan membaca `sell_price` langsung) agar harga grosir/promo/diskon pelanggan (Tahap 3) cukup mengubah satu tempat.
- Harga dan nama di-snapshot ke `sale_items` saat transaksi. Mengubah produk tidak mengubah transaksi lama.

### 7.3 Stok
- Setiap perubahan stok = satu baris `stock_movements` (tidak ada update stok "diam-diam").
- Jenis mutasi MVP: `opening` (stok awal saat produk dibuat), `sale` (negatif), `sale_void` (positif), `adjustment` (koreksi manual, wajib catatan).
- Setting `allow_negative_stock` (default **true**): penjualan tetap boleh walau stok tercatat kurang (data stok di toko sering belum rapi). UI menampilkan lencana "Stok minus" dan produk muncul di daftar perhatian.
- Produk `track_stock = 0` (jasa/barang tanpa stok) tidak membuat mutasi.

### 7.4 Penjualan (use case `SalesService.completeSale`)

Input: `{ id (ULID dibuat saat tombol Bayar ditekan), items: [{productId, qty}], payments: [{method, tendered}], note?, cashierId }`.

Dalam **satu transaksi DB**:
1. Idempotensi: jika `sales.id` sudah ada → kembalikan transaksi itu (cegah dobel karena tap ganda).
2. Muat produk, validasi aktif dan tidak terhapus, hitung harga via `PricingService`.
3. Hitung `subtotal`, `rounding`, `grand_total`; validasi `tendered >= grand_total` untuk tunai.
4. Buat `receipt_no` (7.5), insert `sales`, `sale_items`, `payments`.
5. Untuk produk `track_stock`: insert `stock_movements(type='sale')` dan update `products.stock_qty`.
6. Commit → emit event `sale.completed` (di luar transaksi) → kembalikan `SaleDetail`.

Gagal di langkah mana pun = rollback total, keranjang **tetap utuh**, tampilkan pesan error jelas.

### 7.5 Nomor struk
Format: `{prefix}-{yyMMdd}-{seq4}`, contoh `TRX-261218-0007`. `prefix` dari setting (default `TRX`). `seq` per hari lokal dari tabel `counters` (key `receipt:261218`), dinaikkan di dalam transaksi penjualan (UPDATE lalu SELECT; jangan bergantung pada `RETURNING`).

### 7.6 Void
- Izin `sale.void`. Alasan wajib (min. 3 karakter).
- Dalam satu transaksi: `sales.status='void'`, isi `voided_at/by/reason`; untuk tiap item `track_stock` buat mutasi `sale_void` (+qty) dan kembalikan `stock_qty`; emit `sale.voided`.
- Void hanya bisa sekali. Transaksi void tetap tampil di riwayat dengan lencana, dan **tidak dihitung** di laporan.

### 7.7 Keranjang
- Produk yang sama digabung (qty +1). Qty min 1, maks 9.999 (di `config.ts`).
- Keranjang disimpan ke `settings` key `draft.cart` (debounce 500 ms) dan dimuat ulang saat aplikasi dibuka, agar crash atau aplikasi ditutup tidak menghilangkan keranjang. Dihapus setelah transaksi sukses atau saat dikosongkan.

---

## 8. Spesifikasi fitur MVP

Format: tujuan → perilaku → kriteria penerimaan (AC). Agent wajib memastikan semua AC terpenuhi dan, untuk logika non-UI, ada test otomatis.

### 8.1 Setup awal dan kunci aplikasi
- Pertama kali dibuka (tabel `users` kosong): wizard 3 langkah: (1) nama toko, alamat, telepon, teks kaki struk; (2) nama pemilik + PIN (opsional, bisa dilewati); (3) kategori contoh (centang) lalu "Mulai".
- Membuat user `owner` dan menyimpan profil toko di `settings`.
- Jika PIN diaktifkan: layar kunci saat aplikasi dibuka dan setelah idle `auto_lock_minutes` (default 5, 0 = mati). PIN di-hash dengan PBKDF2 (WebCrypto, salt acak, ≥100.000 iterasi). 5 kali salah → tunggu 30 detik (naik bertahap).
- **AC:** tanpa PIN, aplikasi langsung masuk ke Kasir; dengan PIN, tidak ada data tampil sebelum PIN benar; PIN tidak pernah disimpan atau dicatat di log dalam bentuk asli.

### 8.2 Produk dan kategori

**Daftar produk** (tab Produk)
- Pencarian (debounce 200 ms) pada nama, barcode, SKU. Filter kategori (chip). Urut nama. Paginasi infinite scroll 50 baris, **tanpa memuat foto di query daftar**; foto dimuat lazy per item yang terlihat (IntersectionObserver) dan di-cache LRU (maks 200 object URL, di-revoke saat keluar cache).
- Setiap baris: foto kecil/inisial, nama, kategori, harga jual, stok, lencana (Stok menipis `stock_qty <= min_stock`, Stok minus, Nonaktif).
- Tombol `+` (FAB) membuka form produk baru. Tombol scan di bar pencarian: hasil scan langsung membuka produk atau menawarkan "Tambah produk baru dengan barcode ini".

**Form produk (tambah/ubah)** (halaman penuh di HP, panel samping di tablet)
- **Foto produk di bagian atas** (lihat 8.2.1).
- Field: Nama* (1-100), Barcode (opsional; tombol Scan dan tombol "Buat barcode internal"), SKU (opsional), Kategori (pilih; "+ Kategori baru" inline), Satuan (pcs, bungkus, botol, kaleng, dus, pak, lusin, atau teks bebas), Harga beli, Harga jual*, Lacak stok (toggle, default aktif), Stok awal (hanya saat tambah, jika lacak stok), Stok minimum, Aktif (toggle).
- Validasi dengan zod; pesan error di bawah field, bahasa Indonesia. Barcode duplikat → "Barcode sudah dipakai oleh *{nama}*" + tautan ke produk tersebut. Harga beli > harga jual → peringatan (tidak memblokir).
- "Buat barcode internal": EAN-13 dengan prefix `20` + 10 digit urut dari counter + digit cek, sehingga produk tanpa barcode bisa dicetak labelnya nanti.
- Saat edit, stok **tidak bisa diubah langsung**; tersedia tombol "Sesuaikan stok" (8.4).
- Hapus = soft delete dengan konfirmasi; produk yang pernah terjual tetap muncul di riwayat dengan snapshot.
- Simpan produk + foto + mutasi `opening` dalam **satu transaksi**.

**Kategori:** kelola di Produk > menu "Kategori" (tambah, ubah nama, urutkan, hapus). Menghapus kategori yang masih dipakai → produknya menjadi "Tanpa kategori" (konfirmasi dulu).

#### 8.2.1 Foto produk
- Area foto persegi (1:1) di atas form; ketuk → `PhotoPicker` (bottom sheet): **Ambil foto** / **Pilih dari galeri** / **Hapus foto**. Implementasi lewat adapter `platform/camera.ts` (`Camera.getPhoto`, `CameraSource.Prompt` atau terpisah, `resultType: Uri`); di Android 13+ galeri memakai Photo Picker sistem (tanpa izin storage).
- Pemrosesan di `core/utils/image.ts` (fungsi murni + dapat di-test): decode → **crop tengah persegi** → resize sisi **360 px** → encode **WebP kualitas 0,7** (fallback JPEG jika WebP tidak didukung) → hasil target 15-40 KB. Foto asli **tidak** disimpan.
- Pratinjau langsung, tombol Ganti/Hapus, indikator proses. Foto **opsional**; tanpa foto tampil placeholder berisi inisial nama dengan warna dari hash nama (konsisten).
- Penyimpanan lewat `ProductPhotoRepository` (tabel `product_photos`), ikut transaksi simpan produk. Ganti foto = replace baris.
- Ditampilkan di: grid Kasir, hasil pencarian, daftar produk, halaman penyesuaian stok. Tidak di struk.
- **AC:** (a) menambah produk dengan foto kamera menghasilkan baris `product_photos` ≤ 80 KB; (b) menolak/menangani pembatalan kamera tanpa error; (c) izin kamera ditolak → pesan ramah + tombol "Buka pengaturan" + opsi galeri; (d) daftar 1.000 produk scroll mulus tanpa lonjakan memori (foto lazy); (e) backup-restore membawa foto kembali.

### 8.3 Kasir (layar utama)

**Layout**
- **HP (portrait):** bar atas (kolom cari + tombol scan), chip kategori (scroll horizontal), grid produk 2 kolom (kartu: foto 1:1, nama 2 baris, harga, lencana stok), **bar keranjang melayang** di bawah ("3 item • Rp 45.000" + tombol **Bayar**). Ketuk bar membuka lembar keranjang (bottom sheet penuh).
- **Tablet / lebar ≥ 840 px:** dua panel: grid produk (kiri ~60%) + keranjang permanen (kanan ~40%) dengan tombol Bayar besar di bawah.
- Tombol tampilan Grid/List (preferensi tersimpan).

**Perilaku**
- Ketuk kartu produk → tambah 1 ke keranjang + haptic ringan + animasi singkat. Produk nonaktif tidak muncul di Kasir.
- Pencarian: nama (LIKE, tidak peka huruf besar), SKU, barcode. Jika input cocok **tepat satu barcode** dan berasal dari scanner → otomatis masuk keranjang dan kolom cari dikosongkan.
- **Scanner keyboard-wedge** (USB/Bluetooth): hook `useBarcodeWedge()` menangkap ketukan tombol cepat (< 50 ms antar karakter) yang diakhiri Enter, aktif di seluruh layar Kasir meski tidak ada field yang fokus. Barcode tak dikenal → toast "Barcode tidak terdaftar" + aksi "Tambah produk" (membuka form dengan barcode terisi, lalu kembali ke Kasir dengan produk masuk keranjang).
- **Scan kamera:** tombol scan membuka pemindai (ML Kit; format EAN-13, EAN-8, UPC-A, UPC-E, Code 128, QR). Mode scan beruntun: setelah berhasil, bunyi/haptic dan tetap terbuka sampai "Selesai".
- **Baris keranjang:** foto kecil, nama, harga satuan, stepper (−, qty, +), total baris, tombol hapus. Ketuk qty → numpad kustom. Qty 0 = hapus item (dengan undo lewat toast selama 5 detik).
- "Kosongkan keranjang" dengan konfirmasi. Tombol Bayar nonaktif saat keranjang kosong.
- Banner jika backup gagal/terlambat (8.9) dan jika `verifyStock` menemukan selisih.

**Layar Bayar**
- Total besar di atas. Metode: **Tunai** (satu-satunya di MVP; UI daftar metode dibuat dari data agar mudah ditambah).
- Chip nominal cepat: **Uang pas** + 3-4 pecahan genap berikutnya di atas total (5.000/10.000/20.000/50.000/100.000, tanpa duplikat). Numpad kustom (tanpa keyboard sistem) untuk nominal lain.
- Tampilkan **Kembalian** (hijau, besar) atau **Kurang** (merah). Tombol **Selesaikan** aktif hanya jika uang diterima ≥ total. Tombol dikunci selama proses simpan (cegah dobel; ditambah idempotensi 7.4).
- **Layar sukses:** ikon centang beranimasi, kembalian sangat besar, tombol **Lihat Struk**, **Bagikan**, dan **Transaksi Baru** (fokus utama).
- **AC:** (a) dari keranjang berisi N item sampai transaksi tersimpan ≤ 4 ketukan; (b) mematikan aplikasi di tengah pembayaran tidak meninggalkan data setengah jadi dan keranjang tetap ada; (c) transaksi menghasilkan data yang memenuhi seluruh invarian 6.3; (d) menekan Selesaikan dua kali menghasilkan **satu** transaksi.

### 8.4 Stok (MVP minimal)
- Dari form produk: **Sesuaikan stok**: pilih Tambah / Kurangi / Set jumlah, isi qty dan catatan (wajib untuk kurangi/set), simpan → mutasi `adjustment`.
- Halaman riwayat mutasi per produk (tanggal, jenis, perubahan, stok setelahnya, catatan, oleh siapa).
- Daftar "Perlu perhatian": stok menipis dan stok minus (filter di tab Produk).
- **AC:** invarian stok (6.3 no. 1) terjaga setelah rangkaian penjualan, void, dan penyesuaian acak (property-style test).

### 8.5 Struk
- Model data tunggal `ReceiptDocument` (toko, no. struk, waktu, kasir, item, subtotal, diskon, pajak, pembulatan, total, pembayaran, kembalian, teks kaki). Dibuat oleh `ReceiptBuilder` dari `SaleDetail`.
- Renderer terpisah (interface `ReceiptRenderer<T>`): `HtmlReceiptRenderer` (preview bergaya kertas termal 58 mm), `TextReceiptRenderer` (teks monospace lebar 32/48 kolom, untuk dibagikan lewat WhatsApp/lainnya), dan di Tahap 2 `EscPosReceiptRenderer`. Menambah format baru tidak boleh mengubah builder.
- Aksi: Lihat, Bagikan teks, (Tahap 2: Cetak).
- **AC:** kolom nama/harga/qty sejajar rapi di 32 kolom, nama panjang dipotong/dibungkus, tidak ada karakter non-ASCII yang merusak teks cetak (transliterasi sederhana).

### 8.6 Riwayat transaksi
- Daftar dikelompokkan per hari (judul hari + total hari itu), baris: no. struk, jam, jumlah item, total, lencana **VOID**. Filter: Hari ini / Kemarin / 7 hari / Rentang tanggal; cari no. struk. Paginasi 30 baris.
- Detail: item, pembayaran, kasir, waktu, catatan; aksi Lihat/Bagikan struk dan **Void** (izin `sale.void`, dialog alasan, konfirmasi).
- **AC:** void mengembalikan stok tepat sekali dan tidak bisa diulang; transaksi void tidak masuk total harian.

### 8.7 Pengaturan
Bagian: **Toko** (nama, alamat, telepon, kaki struk, prefix struk), **Penjualan** (pembulatan tunai, izinkan stok minus), **Keamanan** (aktif/ubah/matikan PIN, auto-lock), **Tampilan** (Terang/Gelap/Ikuti sistem, tampilan produk default, layar tetap menyala saat di Kasir), **Backup & Pulihkan** (8.9/Bagian 9), **Perawatan Data** (cek konsistensi stok, perbaiki, info ukuran database), **Tentang** (versi aplikasi, versi skema, ID perangkat, tombol **Kirim log**).

### 8.8 Navigasi dan perilaku sistem
- Navigasi bawah (HP) / rail kiri (tablet): **Kasir, Produk, Riwayat, Pengaturan**. Item nav berasal dari registry.
- Tombol back Android (`App.addListener('backButton')`): tutup sheet/dialog → kembali satu layar → di layar utama minta konfirmasi keluar (tekan dua kali). Tidak boleh keluar tiba-tiba saat ada keranjang berisi.
- `App` lifecycle: saat `pause` → simpan draft keranjang, picu pemeriksaan backup otomatis; saat `resume` → cek auto-lock.
- Status bar menyesuaikan tema; area aman (safe area) dihormati.

---
### 8.9 Layar Backup & Pulihkan (UI; mekanisme di Bagian 9)
- **Kartu status:** waktu backup terakhir, lokasi, ukuran, dan jumlah transaksi sejak backup terakhir. Peringatan kuning jika > 24 jam atau > 50 transaksi tanpa backup; merah jika backup terakhir gagal.
- **Tombol:** *Backup sekarang* (simpan ke folder + tawarkan bagikan), *Kirim backup* (Share sheet → Google Drive/WhatsApp/email), *Pulihkan dari file* (file picker).
- **Pengaturan:** Backup otomatis (aktif default), jumlah salinan yang disimpan (default 14).
- Setelah setup awal, tampilkan **prompt sekali**: "Aktifkan backup otomatis agar data aman jika aplikasi bermasalah."
- Alur pulihkan: pilih file → **pratinjau isi** (tanggal backup, versi aplikasi/skema, jumlah produk, jumlah transaksi) → ketik `PULIHKAN` untuk konfirmasi → proses dengan progress → ringkasan hasil → aplikasi memuat ulang state.

---

## 9. Backup dan restore (spesifikasi teknis)

### 9.1 Format file
Ekstensi `.kasirbak`, isinya **JSON Lines yang di-gzip** (`CompressionStream('gzip')`; fallback tanpa kompresi bila tidak tersedia, ditandai di header).

```
{"kind":"header","app":"kasirku","format":1,"schemaVersion":3,"appVersion":"1.0.0","createdAt":1766000000000,"compressed":true}
{"kind":"row","t":"products","r":{ ...satu baris tabel apa adanya... }}
{"kind":"row","t":"sales","r":{ ... }}
...
{"kind":"footer","counts":{"products":123,"sales":456,"product_photos":80, ...},"totalRows":1234}
```

- Daftar tabel yang di-backup dibaca dari `sqlite_master` (semua tabel aplikasi kecuali `sqlite_*` dan `schema_migrations`), sehingga tabel baru dari fitur mendatang **otomatis ikut** tanpa mengubah kode backup. Pengecualian dideklarasikan eksplisit di `config.ts` jika ada.
- Baris dibaca per halaman (mis. 500 baris) dan ditulis bertahap untuk menjaga memori.
- Integritas: CRC gzip + `footer.counts` dicocokkan saat membaca. Tidak ada footer/ jumlah tidak cocok = file ditolak sebagai rusak.
- Nama file: `kasirku-backup-YYYYMMDD-HHmmss.kasirbak`.
- Tahap 2: opsi enkripsi (AES-GCM, kunci dari passphrase via PBKDF2). Sampai saat itu, UI memberi catatan bahwa file berisi data penjualan dan hash PIN.

### 9.2 Lokasi penyimpanan (harus bertahan setelah uninstall)
Urutan prioritas, ditentukan di spike S2:
1. Tulis ke `Documents/KasirKu/Backup/` lewat `Filesystem` (`Directory.Documents`).
2. Jika gagal (kebijakan scoped storage perangkat), minta pengguna memilih folder/ berbagi lewat **Share sheet** dan tandai status "backup manual diperlukan".
3. Setelah **uninstall/reinstall**, aplikasi tidak bisa membaca ulang file lama secara otomatis. **Pemulihan selalu lewat file picker sistem** (`FilePicker`), yang selalu bisa mengakses file yang dipilih pengguna. Karena itu UI pemulihan tidak boleh mengandalkan "mencari otomatis di folder".

### 9.3 Algoritma backup
1. Ambil `schemaVersion` saat ini. Tulis header.
2. Dalam transaksi **read** tunggal (snapshot konsisten), iterasi tiap tabel per halaman, tulis `row`.
3. Tulis footer, tutup gzip, tulis file ke folder (nama sementara `.tmp` lalu rename atomik).
4. Terapkan retensi (hapus yang tertua di luar N terbaru, hanya file bernama sesuai pola).
5. Simpan `backup.last_at`, `backup.last_size`, `backup.last_status` di `settings`.

### 9.4 Algoritma restore
1. Baca dan validasi header (`app`, `format`). Tolak jika `schemaVersion` backup **lebih baru** dari versi skema aplikasi ("Perbarui aplikasi dulu").
2. Pindai file sekali untuk memvalidasi footer/jumlah dan mengumpulkan ringkasan pratinjau.
3. **Buat snapshot backup dari data saat ini** (disimpan di `Directory.Data/pre-restore/`, simpan 3 terakhir) agar restore bisa dibatalkan.
4. `PRAGMA foreign_keys = OFF` → mulai transaksi → hapus semua isi tabel aplikasi → bangun ulang ke skema backup (`migrateTo(backup.schemaVersion)` pada DB kosong) → insert baris tabel demi tabel (batch) → `PRAGMA foreign_key_check` (jika ada pelanggaran: rollback total) → commit → `PRAGMA foreign_keys = ON`.
5. Jalankan migrasi sisa sampai versi terbaru.
6. Verifikasi: jalankan `verifyStock()` dan hitung jumlah baris vs footer; muat ulang seluruh state aplikasi (container direset).
7. Jika langkah 4-6 gagal: rollback, pulihkan dari snapshot langkah 3, tampilkan error + tombol Kirim log. **Tidak boleh ada keadaan data setengah dipulihkan.**

### 9.5 Backup otomatis
Dikelola `BackupScheduler` (fitur `backup`) yang berlangganan event bus, tanpa fitur lain tahu tentangnya:
- `sale.completed`: setelah 20 transaksi sejak backup terakhir (debounce 2 menit).
- `app.paused`: jika ada transaksi baru sejak backup terakhir dan backup terakhir > 30 menit lalu.
- Pembukaan pertama tiap hari jika belum ada backup hari itu.
- (Tahap 2) `shift.closed`.
- Gagal → simpan status, tampilkan banner di Kasir, jangan mengganggu transaksi. Backup berjalan di latar dengan prioritas rendah dan **tidak boleh memblokir UI** (berpindah per halaman dengan `await` jeda).

### 9.6 Snapshot internal
Selain backup pengguna, ada snapshot otomatis sebelum migrasi (6.5) dan sebelum restore (9.4). Snapshot memakai kode export yang sama, disimpan di `Directory.Data/` (akan hilang saat uninstall; fungsinya hanya pengaman proses update/restore).

### 9.7 AC Backup/Restore
- (a) **Roundtrip:** database berisi produk+foto+transaksi+void → backup → DB kosong → restore → semua tabel identik baris-per-baris (test otomatis di `tests/backup-roundtrip.test.ts`).
- (b) **Antar versi:** backup skema versi N dipulihkan pada aplikasi skema N+k → migrasi sisa berjalan, data utuh (test dengan migrasi tiruan).
- (c) File terpotong atau dimodifikasi ditolak tanpa mengubah data.
- (d) Restore gagal di tengah → data lama utuh.
- (e) Skenario nyata di HP: uninstall → install APK baru → Pulihkan dari file → semua produk, foto, riwayat kembali.

---

## 10. Design system dan UX

Tujuan visual: **modern, bersih, tenang, padat informasi tapi lega**; seperti aplikasi fintech/ritel modern, bukan tampilan template.

### 10.1 Token (di `styles/tokens.css`, dipakai Tailwind lewat `var(--...)`)

```css
:root {
  --bg: #F5F7FA;  --surface: #FFFFFF;  --surface-2: #EEF2F6;  --border: #E2E8F0;
  --text: #0F172A; --text-muted: #64748B;
  --primary: #0F766E; --primary-hover: #115E59; --primary-soft: #CCFBF1; --on-primary: #FFFFFF;
  --success: #15803D; --warning: #B45309; --danger: #DC2626; --info: #1D4ED8;
  --success-soft: #DCFCE7; --warning-soft: #FEF3C7; --danger-soft: #FEE2E2;
  --radius-sm: 8px; --radius: 12px; --radius-lg: 16px; --radius-pill: 999px;
  --shadow-1: 0 1px 2px rgb(15 23 42 / .06), 0 1px 3px rgb(15 23 42 / .08);
  --shadow-2: 0 4px 12px rgb(15 23 42 / .10);
}
[data-theme="dark"] {
  --bg: #0B1220; --surface: #111A2B; --surface-2: #18233A; --border: #24324D;
  --text: #E5E7EB; --text-muted: #94A3B8;
  --primary: #2DD4BF; --primary-hover: #5EEAD4; --primary-soft: #134E4A; --on-primary: #042F2E;
  --success: #4ADE80; --warning: #FBBF24; --danger: #F87171; --info: #60A5FA;
  --success-soft: #14532D; --warning-soft: #422006; --danger-soft: #450A0A;
  --shadow-1: 0 1px 2px rgb(0 0 0 / .4); --shadow-2: 0 4px 12px rgb(0 0 0 / .5);
}
```

- Tema: Terang/Gelap/Ikuti sistem (`prefers-color-scheme`), disimpan di settings; atribut `data-theme` di `<html>`. **Tidak ada warna hex di komponen**, hanya token.
- **Tipografi:** Inter Variable. Skala 12/14/16/20/24/32 px; bobot 400/500/600/700. Angka uang pakai `font-variant-numeric: tabular-nums` agar sejajar. Total belanja dan kembalian memakai ukuran besar (32-40 px, bobot 700).
- **Spasi:** skala 4 px (4, 8, 12, 16, 24, 32). **Target sentuh minimal 48×48 px** untuk kontrol utama kasir.
- **Bentuk:** kartu `--radius` dengan `--shadow-1`, sheet `--radius-lg` di sudut atas, tombol `--radius`. Pemisah tipis, bukan garis tebal.
- **Motion:** 150-200 ms, easing keluar; hanya untuk umpan balik (tambah item, sheet, centang sukses). Hormati `prefers-reduced-motion`.
- **Ikon:** satu set (lucide), ketebalan garis konsisten (1,75-2).
- **Status:** warna **plus** ikon/teks (jangan hanya warna). Kontras teks minimal WCAG AA.

### 10.2 Komponen `ui/` (tanpa logika bisnis, tanpa impor dari features)
`AppShell`, `BottomNav`, `NavRail`, `TopBar`, `Button` (primary/secondary/ghost/danger, ukuran, loading), `IconButton`, `Input`, `MoneyInput`, `SearchInput`, `Select`, `Switch`, `Chip`, `Badge`, `Card`, `ListItem`, `Avatar/InitialPlaceholder`, `BottomSheet`, `Dialog/ConfirmDialog`, `Toast` (dengan aksi Undo), `NumPad`, `QtyStepper`, `EmptyState`, `Skeleton`, `Spinner`, `ProgressBar`, `SectionHeader`, `Banner`, `FormField` (label+error+hint), `PhotoTile`.

Setiap komponen: props bertipe, state fokus/disabled/loading, aksesibel (`aria-*`, label), dan tampil benar di terang/gelap. Sediakan halaman **dev-only** `/dev/ui` yang memajang semua komponen dan state-nya sebagai katalog visual (membantu pengguna menilai tampilan tanpa menunggu fitur selesai).

### 10.3 Prinsip layar
- **Satu aksi utama per layar**, berwarna primary dan mudah dijangkau ibu jari (bawah layar).
- **Empty state** ramah dengan ajakan aksi ("Belum ada produk. Tambah produk pertama").
- **Skeleton** saat memuat, bukan layar kosong. **Toast** untuk hasil aksi ringan; **dialog** hanya untuk aksi destruktif.
- Pesan error: bahasa manusia + apa yang bisa dilakukan, tanpa istilah teknis.
- Landscape/tablet: panel ganda sesuai 8.3; breakpoint di `config.ts` (`md = 840px`).
- Semua teks lewat `i18n/id.ts` (`t('pos.pay')`), termasuk label tombol, error, dan pesan validasi zod.

---

## 11. Integrasi platform (adapter)

Setiap adapter punya **interface** di `core/platform/*.ts`, implementasi native (Capacitor), dan implementasi web/mock untuk `npm run dev` dan test.

| Adapter | Interface inti | Catatan |
|---|---|---|
| `camera` | `pickPhoto(source): Promise<Blob \| null>` | Batal = `null`, bukan error. Tangani izin ditolak |
| `scanner` | `scanOnce()`, `scanContinuous(onCode)` | ML Kit. Perangkat tanpa Google Play Services → fallback ke input manual + scanner keyboard |
| `files` | `writeBackup(name, stream)`, `pickBackupFile()`, `readStream(file)`, `listBackups()` | Lihat 9.2 |
| `share` | `shareText`, `shareFile` | `@capacitor/share` |
| `printer` (Tahap 2) | `listPaired()`, `connect(addr)`, `print(bytes)`, `disconnect()` | ESC/POS Bluetooth Classic (SPP). Jika tidak ada plugin terawat yang sesuai (cek tanggal rilis terakhir dan kompatibilitas versi Capacitor), tulis plugin Capacitor lokal kecil berbahasa Kotlin dengan 4 method di atas. Encoder ESC/POS ditulis sendiri di TS (tanpa dependency), diuji unit |
| `app-lifecycle` | `onPause`, `onResume`, `onBackButton` | Memancarkan event ke event bus |
| `haptics` | `tap()`, `success()`, `error()` | |

---

## 12. Error handling, logging, keamanan

- `AppError(code, userMessage, cause?)` dengan kode terdaftar (`VALIDATION`, `NOT_FOUND`, `DUPLICATE_BARCODE`, `FORBIDDEN`, `STOCK`, `DB`, `BACKUP`, `UNKNOWN`). Service melempar `AppError`; UI memetakan ke pesan i18n. Kesalahan tak dikenal ditampilkan generik dan dicatat lengkap.
- **ErrorBoundary** global + `window.onerror` + `unhandledrejection` → logger → layar "Terjadi masalah" dengan **Muat ulang** dan **Kirim log**. Aplikasi tidak boleh layar putih.
- **Logger:** ring buffer di memori (500 entri) + berkas log di `Directory.Data/logs/app.log`, rotasi 1 MB × 2 berkas. Level `debug|info|warn|error`. **Dilarang** mencatat PIN, isi backup, atau data pelanggan. Menu "Kirim log" membagikan berkas lewat Share.
- Keamanan: PIN PBKDF2; tidak ada izin internet yang dibutuhkan fitur MVP (jangan menambah izin `INTERNET` kecuali Tahap 4; catatan: Capacitor menambahkannya secara default, hapus jika tidak dipakai atau pertahankan dengan alasan tercatat di DECISIONS.md); tidak ada analitik/pelacak pihak ketiga; `webContentsDebugging` mati di rilis.
- Hak akses terpusat di `core/permissions.ts`:

| Izin | Owner | Manager | Kasir |
|---|:-:|:-:|:-:|
| `sale.create` | ✅ | ✅ | ✅ |
| `sale.void` | ✅ | ✅ | ❌ |
| `product.view` | ✅ | ✅ | ✅ |
| `product.create/edit/delete` | ✅ | ✅ | ❌ |
| `stock.adjust` | ✅ | ✅ | ❌ |
| `report.view` | ✅ | ✅ | ❌ |
| `backup.manage` | ✅ | ❌ | ❌ |
| `settings.manage` | ✅ | ❌ | ❌ |
| `user.manage` | ✅ | ❌ | ❌ |

  MVP hanya ada owner, tetapi service sudah memanggil `assertCan(user, permission)` sejak awal sehingga multi-user (Tahap 3) tinggal menambah UI dan data.

---

## 13. Pengujian dan kualitas

### 13.1 Otomatis (wajib lulus di CI sebelum build APK)
- **Unit:** `money`, `date` (batas hari lokal), `barcode` (EAN-13 check digit), `image` (rasio/ukuran hasil), pembuat `receipt_no`, `PricingService`, permissions, ESC/POS encoder (Tahap 2).
- **Service + DB (SqlJsDriver in-memory):** `completeSale` (sukses, stok minus diizinkan/ditolak, idempotensi, rollback saat gagal di tengah), `voidSale`, penyesuaian stok, invarian 6.3 setelah rangkaian operasi acak, `ProductService` (barcode duplikat, soft delete), migrator (urutan, rollback, downgrade ditolak).
- **Backup:** roundtrip, antar versi, file rusak, kegagalan di tengah restore (9.7).
- **Komponen:** komponen `ui/` kunci (NumPad, QtyStepper, MoneyInput) dan alur keranjang dengan Testing Library.
- Target cakupan: ≥ 80% untuk `core/` dan `*-service.ts`. Tidak mengejar angka cakupan untuk UI.
- `lint` dan `typecheck` bersih tanpa peringatan.

### 13.2 Manual di HP (`docs/MANUAL-QA.md`, dijalankan sebelum tiap rilis)
1. Instal APK baru **di atas** versi lama → data utuh (membuktikan keystore tetap).
2. Mode pesawat: seluruh fungsi inti jalan.
3. Matikan paksa aplikasi saat di layar Bayar → buka lagi → keranjang ada, tidak ada transaksi ganda/setengah.
4. Uninstall → instal → Pulihkan dari file `.kasirbak` → data lengkap termasuk foto.
5. Foto: ambil dari kamera, pilih dari galeri, batal, izin ditolak.
6. Scan kamera, scanner keyboard (jika ada), barcode tak dikenal.
7. 1.000+ produk hasil seed: pencarian < 100 ms, scroll mulus.
8. Rotasi layar, mode gelap, tablet/landscape, tombol back di tiap layar.
9. Void transaksi → stok kembali, laporan benar.
10. Baterai/panas wajar setelah 30 menit pemakaian terus-menerus.

### 13.3 Data uji
`features/dev-tools` (hanya `import.meta.env.DEV`, tidak masuk APK rilis): tombol "Seed 50/1.000 produk + 500 transaksi" dengan data acak realistis (nama produk Indonesia, harga masuk akal).

---

## 14. Non-fungsional (target terukur)

| Aspek | Target |
|---|---|
| Ukuran APK release | < 8 MB |
| Cold start sampai layar Kasir | < 2,5 detik di HP kelas menengah |
| Pencarian produk (10.000 produk) | < 100 ms |
| Tambah item ke keranjang → UI terbarui | < 50 ms |
| Selesaikan transaksi (simpan) | < 300 ms |
| Backup 10.000 transaksi + 1.000 foto | selesai < 15 detik, UI tetap responsif |
| Android minimum | mengikuti minSdk Capacitor terpasang |
| Aksesibilitas | kontras AA, label `aria`, ukuran teks mengikuti skala sistem |

---

## 15. Titik perluasan untuk fase berikutnya (rancang sekarang, bangun nanti)

| Fitur nanti | Titik sambung yang sudah ada | Yang akan ditambah |
|---|---|---|
| Cetak Bluetooth | `ReceiptRenderer`, adapter `printer` | `EscPosReceiptRenderer`, UI pilih printer, plugin lokal bila perlu |
| Shift kasir | `sales` (tambah kolom), event bus | tabel `shifts`, `cash_movements`, fitur `shifts`; backup otomatis berlangganan `shift.closed` |
| Laporan | `sales`/`sale_items` snapshot lengkap, indeks `sold_at` | fitur `reports` (repository query agregat; komponen grafik SVG) |
| Multi-user | `users`, `assertCan`, `cashier_id` | UI kelola user, login per kasir, audit |
| Diskon/promo | `sale_items.discount_amount`, `sales.discount_total`, `PricingService` | aturan promo di `PricingService`, UI diskon di keranjang |
| Metode bayar lain | tabel `payments.method`, daftar metode berbasis data | metode QRIS/transfer/debit, split payment di layar Bayar |
| Pelanggan/piutang | `sales.customer_id` (migrasi) | tabel `customers`, `receivables` |
| Satuan/harga bertingkat | `PricingService` | `product_units`, `product_prices` |
| Sinkron cloud | ULID, `updated_at`, `deleted_at`, repository per-tabel | tabel `sync_outbox`, `SyncService`, resolusi konflik (Tahap 4 punya PRD sendiri) |

---

## 16. Rencana eksekusi agent (milestone)

Aturan: satu milestone per sesi; jangan mulai milestone berikut sebelum **Definition of Done (DoD)** milestone sekarang terpenuhi. Setelah tiap milestone: commit, push, pastikan CI hijau, tulis ringkasan di `docs/DECISIONS.md`.

**DoD umum:** `lint`, `typecheck`, `test` lulus; tidak ada `TODO` tanpa catatan; semua teks UI di `i18n`; AC fitur terkait terpenuhi; tidak melanggar aturan dependensi (Bagian 4).

| M | Isi | DoD khusus |
|---|---|---|
| **M0** | Scaffold: Vite+Preact+TS, Tailwind+token, ESLint/Prettier/Vitest, struktur folder, `cap add android`, kustom manifest/gradle (5.2), workflow CI dan build, ikon/splash, `AGENTS.md`, `docs/`. **Spike S1-S4** (Bagian 17) | APK **bertanda tangan** dari Actions terpasang di HP dan menampilkan halaman uji; instal ulang di atas versi lama berhasil |
| **M1** | Core: `DbDriver` (native + web + sql.js), migrator, migrasi 001, util (`money`, `date`, `id`, `barcode`, `image`), event bus, errors, logger, i18n, permissions | Test migrator + util lulus; aplikasi membuka DB di HP dan di browser dev |
| **M2** | Design system + AppShell + routing/registry + tema + katalog `/dev/ui` + layar kunci/setup awal | Katalog komponen terang/gelap; navigasi + tombol back benar; wizard setup jalan |
| **M3** | Produk + kategori + foto + scan barcode + penyesuaian stok + dev-tools seed | AC 8.2 dan 8.4 terpenuhi di HP; seed 1.000 produk mulus |
| **M4** | Kasir: grid, cari, wedge+kamera scan, keranjang (draft persisten), Bayar tunai, `completeSale`, sukses, struk (preview+bagikan) | AC 8.3 dan 8.5; test `completeSale` dan invarian lulus |
| **M5** | Riwayat + detail + void | AC 8.6; test void + invarian stok |
| **M6** | Pengaturan lengkap, PIN/auto-lock, Backup/Restore penuh + auto backup + snapshot | AC 9.7 (a)-(e) lulus, termasuk skenario uninstall-reinstall di HP |
| **M7** | Pengerasan: performa (Bagian 14), aksesibilitas, QA manual penuh, perbaikan bug, rilis **v1.0.0** via tag | Semua item `MANUAL-QA.md` lulus |

Prompt awal per sesi (disarankan): *"Baca PRD.md dan AGENTS.md. Kerjakan milestone M{n} saja sesuai Bagian 16. Jangan mengerjakan fitur di luar milestone. Setelah selesai, jalankan lint/typecheck/test, ringkas apa yang dibuat dan keputusan yang diambil di docs/DECISIONS.md."*

---

## 17. Risiko dan spike (diselesaikan di M0, sebelum fitur dibangun)

Spike = percobaan kecil yang membuktikan asumsi teknis. Hasil dan keputusan dicatat di `docs/DECISIONS.md`. **Jika sebuah spike gagal, berhenti dan laporkan; jangan membangun fitur di atas asumsi yang belum terbukti.**

| ID | Asumsi yang diuji | Cara uji | Rencana cadangan |
|---|---|---|---|
| S1 | Plugin SQLite native berjalan di APK: CRUD, transaksi dengan rollback, `foreign_keys=ON`, string panjang (base64 ±50 KB), jumlah baris besar | Halaman uji di APK dari Actions | Ganti implementasi `DbDriver` (interface tetap) |
| S2 | Penulisan ke `Documents/KasirKu/Backup/` berhasil di Android 10-15 dan **file bertahan setelah uninstall**; pemilihan ulang via file picker berfungsi | Tulis file → uninstall → install → pilih lewat picker | Jalur Share sheet + folder pilihan pengguna (SAF) |
| S3 | Kamera, galeri (Photo Picker), canvas → WebP 360 px berjalan, ukuran hasil sesuai | Halaman uji foto | Fallback JPEG |
| S4 | ML Kit scan EAN-13 jalan; scanner keyboard-wedge terdeteksi oleh hook | Uji dengan barcode produk nyata | Input manual + scanner keyboard saja |
| S5 (Tahap 2) | Cetak ESC/POS lewat Bluetooth ke printer 58 mm milik pengguna | Plugin/ plugin lokal | Bagikan struk sebagai gambar/teks |
| S6 | `CompressionStream` gzip tersedia di WebView target | Cek runtime | Backup tanpa kompresi (header `compressed:false`) |

Risiko lain: **kehilangan keystore** (mitigasi 5.3), **WebView lama** di HP murah (uji di perangkat minimum yang tersedia), **plugin tidak terawat** (semua plugin dibungkus adapter sehingga mudah diganti), **data tumbuh besar** (foto base64; tampilkan ukuran DB di Perawatan Data, batasi 360 px).

---

## 18. Aturan kerja agent (salin ke `AGENTS.md` di M0)

1. Baca `PRD.md` sebelum mulai. Kerjakan **hanya** milestone yang diminta. Jangan menambah fitur di luar PRD; jika menurutmu ada yang kurang, catat usulan di `docs/DECISIONS.md` dan lanjutkan sesuai PRD.
2. Patuhi layering dan aturan dependensi (Bagian 4). Jangan memanggil SQL/plugin dari komponen.
3. Semua teks UI di `core/i18n/id.ts`. Semua warna dari token. Semua konstanta di `config.ts`.
4. Uang **integer**. Waktu **epoch ms UTC**. ID **ULID**.
5. Jangan mengubah migrasi yang sudah ada; perubahan skema = migrasi baru bernomor berikutnya.
6. Setiap perubahan stok harus lewat `stock_movements` dalam transaksi yang sama.
7. Operasi multi-tabel **wajib** dalam `db.transaction`.
8. Tulis test bersama kodenya untuk semua logika non-UI. Jangan menghapus atau melemahkan test agar lulus.
9. Jalankan `npm run lint && npm run typecheck && npm test` sebelum menyatakan selesai.
10. Dependency baru hanya jika benar-benar perlu; catat alasan dan ukuran di `docs/DECISIONS.md`. Hindari yang ada di daftar dilarang (Bagian 3).
11. Jangan pernah commit rahasia (`*.jks`, password, `.b64`). Jangan mencatat data sensitif di log.
12. Perubahan pada `android/` didokumentasikan di `docs/DECISIONS.md`.
13. Jika spike atau tes gagal, **hentikan dan laporkan** dengan log, jangan menambal diam-diam.
14. Gaya kode: fungsi kecil, nama jelas, komentar hanya untuk "mengapa" (bukan "apa"). Satu file ≈ ≤ 300 baris.
15. Setelah selesai, ringkas: apa yang dibuat, file penting yang berubah, keputusan yang diambil, dan hal yang perlu diuji manual oleh pemilik di HP.

---

*Akhir dokumen. Versi dokumen: 1.0.*
