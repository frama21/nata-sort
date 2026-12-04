# SelectionMark

Penanda pilihan khas suite: potongan logo app di sudut kanan atas item terpilih.

## Aturan
- RONA titik, NATA kotak, KALA batang. Posisi, ukuran (`mark-piece`), dan jarak sama di tiga app.
- Hanya untuk item yang dipilih user (thumbnail, clip, folder). Bukan untuk status lain.
- Selalu bersama garis pilihan 2px `--accent-strong`, supaya pilihan tetap terbaca tanpa melihat warna.
- Pada item yang berisi warna sendiri (clip KALA, chip berwarna), garis pilihan menjadi dua lapis: 2px `bg` di dalam lalu 2px `--accent-strong` di luar, agar tepi tetap terbaca di atas warna apa pun. Potongan tetap di sudut kanan atas.

## Kontras warna logo
- Warna logo sebagai grafik di tema terang tidak lolos 3:1 terhadap `surface-1` (temuan RONA: teal 2,38:1). Karena itu potongan tidak boleh menjadi satu-satunya penanda pilihan; garis pilihan 2px `--accent-strong` yang membawa kontras (lolos 3:1 di kedua tema), dan potongan hanya penanda identitas app.
- Pasangan yang lolos hanya `--accent-strong` terhadap `surface-1` sampai `surface-3` dan `bg`. Jangan menggambar potongan dengan `--*-accent` di atas latar terang tanpa garis di sampingnya.
