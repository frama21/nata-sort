# SelectionMark

Penanda pilihan khas suite: potongan logo app di sudut kanan atas item terpilih.

## Aturan
- RONA titik, NATA kotak, KALA batang. Posisi, ukuran (`mark-piece`), dan jarak sama di tiga app.
- Hanya untuk item yang dipilih user (thumbnail, clip, folder). Bukan untuk status lain.
- Selalu bersama garis pilihan 2px `--accent-strong`, supaya pilihan tetap terbaca tanpa melihat warna.
- Pada item yang berisi warna sendiri (clip KALA, chip berwarna), garis pilihan menjadi dua lapis: 2px `bg` di dalam lalu 2px `--accent-strong` di luar, agar tepi tetap terbaca di atas warna apa pun. Potongan tetap di sudut kanan atas.
