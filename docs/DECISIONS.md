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
