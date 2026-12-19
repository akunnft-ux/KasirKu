# Laporan Analisis: Error pada Spike S1 (SQLite Native) — KasirKu

- **Repo:** https://github.com/akunnft-ux/KasirKu (branch `main`, status M0 scaffold)
- **File yang dianalisis:** `src/app/SpikeHarness.tsx`, komponen `S1Sqlite`
- **Plugin:** `@capacitor-community/sqlite ^6.0.0`, Capacitor ^6.2
- **Tanggal laporan:** 18 Desember 2026

---

## 1. Ringkasan Eksekutif

Log S1 menampilkan satu baris `FAIL — Error: Run: No available connection for database spike_s1`, padahal seluruh langkah lain berstatus OK dan berakhir dengan "S1 selesai".

**Kesimpulan:** SQLite native, foreign key, rollback, payload besar, dan bulk insert 2000 baris **berfungsi di perangkat**. Error tersebut kemungkinan besar bukan kegagalan plugin, melainkan **race condition akibat dua eksekusi `run()` S1 yang berjalan bersamaan** (misalnya tombol ditekan dua kali cepat).

**Tingkat keyakinan:** sedang-tinggi. Ini kesimpulan dari pembacaan kode dan pola log, bukan dari reproduksi di perangkat. Verifikasinya ada di bagian 5.

---

## 2. Temuan Log

Log dibaca dari bawah (terlama) ke atas (terbaru):

| # | Waktu | Hasil | Pesan |
|---|-------|-------|-------|
| 1 | 21.28.18 | FAIL | `Error: Run: No available connection for database spike_s1` |
| 2 | 21.28.18 | OK | DB dibuka |
| 3 | 21.28.18 | OK | `PRAGMA foreign_keys = 1` |
| 4 | 21.28.18 | OK | Tabel dibuat (reset bersih) |
| 5 | 21.28.18 | OK | INSERT+SELECT (rows=1) |
| 6 | 21.28.18 | OK | UPDATE (qty=7) |
| 7 | 21.28.18 | OK | Payload besar (length=51200) |
| 8 | 21.28.18 | OK | Rollback OK (i2 tidak ada) |
| 9 | 21.28.29 | OK | Insert 2000 baris (count=2000) |
| 10 | 21.28.29 | OK | Foreign key enforcement aktif |
| 11 | 21.28.29 | OK | S1 selesai |

Pengamatan penting:

- Satu run berhasil sampai akhir, termasuk `S1 selesai`. Jadi jalur kode utama sehat.
- Error berasal dari panggilan `db.run(...)` (prefiks `Run:`). Artinya koneksi bernama `spike_s1` sudah tidak terdaftar di plugin saat query dijalankan.
- FAIL terjadi pada detik yang sama dengan awal run. Itu ciri benturan antar-eksekusi, bukan masalah performa atau data besar.
- Urutan baris yang janggal (FAIL muncul "sebelum" DB dibuka) konsisten dengan `clear()` milik run kedua yang menghapus log run pertama, lalu error run pertama masuk belakangan.

---

## 3. Akar Masalah

Di `S1Sqlite.run()`:

1. Tidak ada guard terhadap eksekusi ganda. Tombol tidak punya `disabled`, dan `running` adalah state React yang baru berlaku setelah render berikutnya, sehingga tap kedua bisa lolos.
2. Nama database selalu sama (`spike_s1`).
3. Setiap run diawali dengan pembersihan:
   ```ts
   try { await sqlite.closeConnection(dbName, false); } catch {}
   try { await CapacitorSQLite.deleteDatabase({ database: dbName }); } catch {}
   ```
4. Jika dua run berjalan paralel, pembersihan run B **menutup dan menghapus koneksi milik run A**. Run A kemudian gagal di `db.run(...)` dengan "No available connection". Run B lanjut normal sampai selesai.

Skenario:

```
Run A: createConnection -> open -> execute ... db.run()  <- gagal: koneksi sudah ditutup
Run B:      closeConnection + deleteDatabase -> createConnection -> ... -> S1 selesai
```

Hipotesis alternatif (kurang mungkin, tetap perlu dicatat): perilaku internal plugin v6 pada penutupan koneksi atau pemakaian ulang nama koneksi. Hipotesis ini baru relevan jika error tetap muncul pada tap tunggal.

---

## 4. Rekomendasi

### 4.1 Wajib (perbaikan langsung)

**R1. Tambahkan guard sinkron pada `S1Sqlite`.**

```tsx
import { useRef, useState } from 'preact/hooks';

function S1Sqlite() {
  const { logs, add, clear } = useLogs();
  const [running, setRunning] = useState(false);
  const busy = useRef(false); // guard sinkron, tidak menunggu render

  const run = async () => {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    clear();
    try {
      // ... isi lama tidak berubah ...
    } catch (e) {
      add(false, `Error: ${errMsg(e)}`);
    } finally {
      busy.current = false;
      setRunning(false);
    }
  };
  // ...
}
```

**R2. Nonaktifkan tombol saat berjalan.**

```tsx
<Btn onClick={() => void run()} disabled={running}>
  {running ? 'Running...' : 'Jalankan S1'}
</Btn>
```

Komponen `Btn` perlu prop `disabled?: boolean`, diteruskan ke `<button disabled={props.disabled}>`, dengan gaya `opacity-50 pointer-events-none` saat disabled.

**R3. Terapkan guard yang sama di komponen spike lain** (`S2Backup`, S3, S4) yang memakai pola `running`. Pola kodenya sama, jadi risiko klik ganda juga sama.

### 4.2 Sangat disarankan (sebelum M1)

**R4. Jadikan koneksi database satu instance (singleton).**
Saat membangun `DbDriver` di M1: buka koneksi sekali saat aplikasi start, simpan, dan pakai ulang. Jangan `closeConnection` atau `deleteDatabase` per operasi. Dua pemanggil yang sama-sama membuka dan menutup koneksi akan memunculkan error ini lagi di aplikasi sungguhan, dan di sana akibatnya bisa berupa transaksi penjualan yang hilang.

**R5. Serialisasikan akses tulis (antrean/mutex).**
Bungkus operasi DB dalam antrean promise sederhana:

```ts
let chain: Promise<unknown> = Promise.resolve();
export function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => undefined);
  return next;
}
```

Ini terutama penting untuk transaksi (`beginTransaction` sampai `commitTransaction`). Dua transaksi yang saling menyela pada satu koneksi akan merusak konsistensi.

**R6. Nama DB unik per run untuk spike.**
Alternatif lebih ringan untuk harness: `const dbName = 'spike_s1_' + Date.now()`, agar run yang tumpang-tindih tidak saling menghapus. Hapus DB di akhir run. Guard di R1 tetap dipakai.

### 4.3 Perbaikan kualitas harness

**R7. Beri penanda run di setiap log.**
Tambahkan ID run singkat (misalnya `#a3f`) di awal pesan log. Jika ada run ganda, langsung terlihat dan tidak membingungkan.

**R8. Ubah log menjadi terurut kronologis (terlama di atas) atau beri jelas label arah.**
Log yang tampil terbalik membuat salah baca urutan kejadian.

**R9. Pastikan `db.close()` dan `closeConnection` dijalankan di `finally`**, bukan hanya di jalur sukses. Saat ini jika ada error di tengah, koneksi `spike_s1` tertinggal terbuka. Run berikutnya baru membersihkannya.

---

## 5. Rencana Verifikasi

1. Terapkan R1-R3, build APK lewat GitHub Actions, dan install.
2. Jalankan S1 dengan **satu tap**. Hasil yang diharapkan: semua OK, **tanpa baris FAIL**.
3. Uji paksa: tap tombol dua kali cepat. Hasil yang diharapkan: tombol nonaktif dan hanya satu run yang berjalan.
4. Jalankan S1 tiga kali berturut-turut (setelah masing-masing selesai) untuk memastikan "reset bersih" tetap aman.
5. Jika FAIL tetap muncul pada tap tunggal, hipotesis plugin menjadi utama. Kumpulkan: log lengkap, versi plugin terpasang (`npm ls @capacitor-community/sqlite`), dan log `adb logcat` yang disaring `SQLite`/`Capacitor`.

**Kriteria lulus S1 (untuk menutup M0):** satu run bersih tanpa FAIL, FK aktif, rollback terbukti, 2000 baris tersimpan, dan klik ganda tidak menimbulkan error.

---

## 6. Catatan Lanjutan untuk PRD/Arsitektur

- Arsitektur berlapis `UI -> Service -> Repository -> DbDriver` sudah tepat. Letakkan singleton koneksi dan antrean serial (R4, R5) di dalam `DbDriver`, supaya lapisan atasnya tidak perlu tahu.
- Temuan ini layak dicatat di `docs/DECISIONS.md`: "Satu koneksi DB per aplikasi; semua akses lewat antrean serial; pembukaan/penutupan koneksi hanya saat start/stop aplikasi."
- Tambahkan butir ke `docs/MANUAL-QA.md`: "Tap ganda tombol aksi tidak menimbulkan eksekusi ganda" (berlaku juga untuk tombol Bayar di M3).

---

## 7. Batasan Laporan

- Analisis berdasarkan pembacaan kode `S1Sqlite` dan log yang diberikan. Belum ada reproduksi di perangkat.
- Bagian repo lain (S2-S4, workflow CI, konfigurasi Android) tidak dinilai dalam laporan ini.
