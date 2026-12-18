# AGENTS.md — Aturan Kerja Agent (KasirKu)

> Salinan dari PRD.md Bagian 18. Jika bertentangan, PRD.md menang.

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
