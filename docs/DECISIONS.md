# DECISIONS.md — Log Keputusan KasirKu

Format: tanggal, keputusan, alasan, dampak.

## 2026-12-18 — M0 Scaffold

- **Capacitor 6 (bukan 7):** Dipilih agar selaras dengan workflow contoh PRD (JDK 17). PRD mengizinkan Cap 6/7 asalkan JDK disamakan. Dampak: plugin yang dipakai dipilih versi kompatibel Cap 6 (`@capacitor-mlkit/barcode-scanning@^6`, `@capawesome/capacitor-file-picker@^6`).
- **`android/` akan di-commit setelah `npx cap add android`:** Sesuai PRD 5.1. Workflow tidak menjalankan `cap add`, hanya `cap sync`.
- **`webContentsDebuggingEnabled: false` di `capacitor.config.ts`:** Debugging webview hanya untuk build debug (PRD 5.2). Konfigurasi debug/release detail di sisi Android.
- **ESLint no-restricted-imports dipasang sebagai guardrail awal:** Untuk menegakkan aturan layering PRD 4.1-4.5. Aturan akan diperketat bila ada pola pelanggaran nyata.
- **Keystore/signing belum dibuat oleh agent:** Keystore adalah aksi manual pemilik (PRD 5.3). Tanpa secret `KEYSTORE_BASE64` dkk, workflow build akan gagal pada langkah decode/signing; ini disengaja sampai pemilik menyiapkan keystore.
- **Spike S1-S4 belum dieksekusi di perangkat:** Membutuhkan APK terpasang di HP + perangkat/aksi manual. Halaman uji M0 disiapkan sebagai entry point verifikasi.

## Usulan (di luar PRD, belum dikerjakan)
- (kosong)

## 2026-12-18 — M0 Lanjutan (Spike Harness + Repo)

- **Spike harness ditambahkan di `src/app/SpikeHarness.tsx`:** Halaman uji interaktif untuk S1-S4 (SQLite native, tulis/list/pick file Documents, kamera/galeri→WebP 360px, ML Kit scan + deteksi keyboard-wedge). Ini kode harness M0 (bukan fitur produksi); import plugin Capacitor langsung di `src/app/` diterima untuk tujuan spike, akan diganti pola adapter/driver pada milestone fitur terkait.
- **S1 web-skip:** Spike S1 SQLite native menolak berjalan di browser (target verifikasi APK). Verifikasi web untuk DB akan memakai SqlJsDriver di M1.
- **Repo git diinisialisasi di folder `KasirKu/`** (branch `main`), commit awal tanpa rahasia. `android/` ikut di-commit sesuai PRD 5.1.

## S1 Spike — Fix v0.1.6 (berdasarkan LAPORAN-S1-KasirKu.md)

- **Gejala:** baris `FAIL — Run: No available connection for database spike_s1` muncul, tetapi seluruh langkah S1 sampai "S1 selesai" tercatat OK.
- **Akar masalah (evidence dari log + kode):** dua eksekusi S1 berjalan paralel (tap ganda / state React terlambat). Run B melakukan `closeConnection/deleteDatabase` pada nama DB yang sama (`spike_s1`) sehingga run A kehilangan koneksi.
- **Fix (M0 harness):** guard sinkron `busy` ref + `disabled` pada tombol (S1-S4), reset guard di `finally`, penanda run-id di log S1, serta `db.close()`/`closeConnection` dipindah ke `finally`.
- **Catatan untuk M1 (arsitektur, belum diimplementasi):** `DbDriver` harus memakai satu koneksi singleton per app + antrean serial (mutex/promise chain) untuk operasi tulis/transaksi; jangan buka/tutup koneksi per operasi. Tombol aksi kritis (mis. Bayar) wajib anti double-submit.

## M0 Spike — Hasil (HP, v0.1.6)
- **S1 SQLite native:** PASS (v0.1.6, run #3015) — DB buka, FK ON, CRUD, payload 50KB, rollback FK terbukti, insert 2000 baris, FK enforcement aktif.
- **S2 Backup file (Documents):** PASS (dikonfirmasi user; tulis/list/pick OK, termasuk skenario reinstall).
- **S3 Kamera/Galeri → WebP 360px:** PASS (dikonfirmasi user).
- **S4 Scan barcode (ML Kit + wedge):** PASS (dikonfirmasi user).
- **Gate M0:** spike lulus → lanjut M1.

## M1 — Core (DbDriver, migrator, util, event bus, errors, logger, i18n, permissions)

- **DbDriver:** interface `DbDriver/SqlExecutor` sesuai PRD 6.4. Implementasi:
  - `SqliteNativeDriver` (Capacitor SQLite, plugin tx API + mutex antrean promise). Dipakai di APK/native.
  - `SqlJsDriver` (sql.js) untuk browser dev/test. WASM di-resolve dari `node_modules` (cwd) di node/vitest; `/node_modules/...` di browser dev.
- **Migrator:** tabel `schema_migrations`, validasi (urut, tanpa gap/ganda), tolak DB lebih baru dari app, `migrateTo(version)`, tiap migrasi dalam transaksi.
- **Migrasi 001-init:** sesuai skema PRD 6.2 (settings, counters, users, categories, products, product_photos, stock_movements, sales, sale_items, payments + indeks).
- **Util:** `money` (format/parse/rounding), `date` (epoch ms), `id` (ULID via `ulidx`), `barcode`, `image` (crop 1:1 + WebP 360px).
- **Lainnya:** event bus sederhana, errors, logger (console dibungkus), permissions/role matrix, `openDb()` dipanggil saat startup App.
- **Catatan dev:** tambah shim tipe lokal `src/types/sql.js.d.ts` (tanpa dep baru) karena `@types/sql.js` tidak terpasang.
- **Verifikasi:** `npm run lint && npm run typecheck && npm test` lulus (16 tests). `npm run build` lulus.

## MVP shortcut (permintaan user: "langsung buat MVP")

- **Keputusan:** atas permintaan pemilik, MVP dibuat langsung sebagai jalur vertikal (melewati pemisahan M2-M6 per sesi) tapi tetap mengikuti PRD (layering, money integer, ULID, transaksi DB, stock movement per perubahan stok, i18n/config/token, no secrets).
- **Yang sudah ada (MVP minimal berjalan):**
  - Bootstrap owner default + setting default (tanpa wizard/PIN penuh).
  - Produk/kategori: list/cari, tambah/edit/hapus (soft delete), kategori tambah cepat.
  - Kasir: grid produk, keranjang, bayar tunai (nominal cepat/uang pas), `completeSale` dalam 1 transaksi DB (idempotensi sale id, snapshot item, payment, mutasi stok `sale`).
  - Riwayat: list/detail, void (alasan wajib di UI prompt) + mutasi `sale_void` dalam transaksi.
  - Pengaturan minimal: nama toko/prefix struk, info versi/skema, link spike.
- **Belum lengkap vs PRD (harus dilanjut):** wizard setup+PIN/lock penuh (M2/M8.1), AppShell/registry/katalog `/dev/ui` penuh (M2), foto produk UI+crop pipeline terintegrasi end-to-end, scan barcode kamera/wedge di kasir, draft keranjang persisten, receipt renderer/print/share, backup/restore UI+engine penuh, stock adjustment screen/perawatan data, aksesibilitas/performa/QA M7.
- **Verifikasi:** `npm run lint && npm run typecheck && npm test` lulus (16 tests). `npm run build` lulus.
