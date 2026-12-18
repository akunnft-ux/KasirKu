# MANUAL-QA.md — Checklist Uji Manual di HP

> Jalankan sebelum tiap rilis. Sumber: PRD Bagian 13.2.

## Sebelum rilis (wajib)

- [ ] 1. Instal APK baru **di atas** versi lama → data utuh (membuktikan keystore tetap).
- [ ] 2. Mode pesawat: seluruh fungsi inti jalan.
- [ ] 3. Matikan paksa aplikasi saat di layar Bayar → buka lagi → keranjang ada, tidak ada transaksi ganda/setengah.
- [ ] 4. Uninstall → instal → Pulihkan dari file `.kasirbak` → data lengkap termasuk foto.
- [ ] 5. Foto: ambil dari kamera, pilih dari galeri, batal, izin ditolak.
- [ ] 6. Scan kamera, scanner keyboard (jika ada), barcode tak dikenal.
- [ ] 7. 1.000+ produk hasil seed: pencarian < 100 ms, scroll mulus.
- [ ] 8. Rotasi layar, mode gelap, tablet/landscape, tombol back di tiap layar.
- [ ] 9. Void transaksi → stok kembali, laporan benar.
- [ ] 10. Baterai/panas wajar setelah 30 menit pemakaian terus-menerus.

## M0 (spike / scaffold)

- [ ] S1. APK terpasang di HP, menampilkan halaman uji M0.
- [ ] S1. SQLite native: CRUD, transaksi rollback, `foreign_keys=ON`, string base64 besar (±50 KB), jumlah baris besar.
- [ ] S2. Tulis backup ke `Documents/KasirKu/Backup/` berhasil; file bertahan setelah uninstall; bisa dipilih ulang via file picker.
- [ ] S3. Kamera/galeri (Photo Picker) → crop 1:1 → WebP 360 px; ukuran hasil sesuai.
- [ ] S4. ML Kit scan EAN-13 jalan; scanner keyboard-wedge terdeteksi hook.
- [ ] Instal ulang APK di atas versi lama berhasil (tanda tangan sama).

## Catatan uji

| Tanggal | Versi | Perangkat | Hasil | Catatan |
|---|---|---|---|---|
|  |  |  |  |  |
