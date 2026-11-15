# StatusBar

Bilah bawah desktop: indikator aktivitas di kiri, hitungan di kanan. Teks 12px, angka tabular. Tinggi `statusbar` 24px, `surface-1`, garis atas `border`.

## Indikator aktivitas (kiri)
- Satu-satunya tempat status simpan dan proses berjalan di desktop. Diam: ikon centang `success` + "Tersimpan". Sibuk: spinner 16px + pesan proses ("Menyimpan…", "Menyortir 3 dari 10", "Membaca folder…"), lalu kembali ke "Tersimpan" saat selesai.
- `role="status"`, `aria-live="polite"`. Pesan gagal tidak di sini: memakai Toast `danger`.
- TopBar desktop tidak memuat indikator ini.

## HP
- StatusBar tidak tampil. Indikator aktivitas pindah ke TopBar, di kanan sebelum tombol ikon, bentuk sama (ikon/spinner + teks 12px; teks boleh disembunyikan bila sempit, ikon tetap dengan `aria-label`).

## Fitur RONA yang dipertahankan
- Badge penyimpanan (OPFS / IndexedDB, Badge netral 12 px) di kanan, teks idle "Ready", dan status "Save failed" (ikon alert `danger` + teks) di bilah selain toast.
