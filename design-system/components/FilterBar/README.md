# FilterBar

Chip filter katalog di atas grid. Chip aktif memakai `--accent-soft` dan garis `--accent-strong`. Jumlah hasil selalu tampil di kanan.

## Isi dan perilaku (NATA grid dan filmstrip)
- Satu baris di atas grid (mode Grid) atau di atas filmstrip (mode Satu), tinggi 40 px, chip `small` 28 px berjarak 8 px, bergulir horizontal di HP tanpa scrollbar.
- Chip, dari kiri: **Rating** (menu: "Semua", "1+ bintang" … "5 bintang"; aktif menampilkan "★ 3+"), **Label** (menu SwatchPicker lima label, multi pilih; aktif menampilkan titik warna yang dipilih), **Flag** (menu: Semua, Dipilih, Ditolak, Tanpa flag), **Belum disortir** (toggle, khusus NATA). Di kanan: jumlah hasil "12 dari 240", lalu tombol `text` "Reset" bila ada filter aktif.
- Filter hanya menyaring tampilan: navigasi panah, pintasan folder, "U" (berikutnya yang belum disortir), dan pilihan mengikuti foto yang terlihat. Foto yang keluar dari filter karena diberi tanda tetap tampil sampai pindah foto (tidak hilang di tangan user).
- Tanpa hasil: EmptyState kecil "Tidak ada foto yang cocok" dengan tombol "Reset filter".
- Filter tidak disimpan ke katalog; disimpan per project di perangkat (localStorage), dan direset saat project lain dibuka.
