# CatalogMarks

Rating, label warna, dan flag dari `.creative-suite.json`, tampil sama di tiga app.

## Aturan
- Rating 0 sampai 5 bintang; klik bintang yang sama mengosongkan. Label dan flag diubah lewat kelompok Katalog di MetadataPanel (SwatchPicker, SegmentedControl); CatalogMarks sendiri hanya bintang yang bisa diklik.
- Label warna: lima preset dari token `label-*`, atau warna custom `#rrggbb` (katalog v2; titik berwarna itu langsung dari nilai yang sudah divalidasi, dengan garis dalam tipis agar putih dan hitam terlihat; nama aksesibel "Label #14b8a6"). Flag selalu dengan ikon dan kata ("Dipilih", "Ditolak").
- Pintasan sama persis di tiga app: Shift+1 sampai Shift+5 memberi rating; menekan rating yang sama lagi melepasnya, Shift+0 selalu mengosongkan. Label: Shift+6 merah, Shift+7 kuning, Shift+8 hijau, Shift+9 biru; ungu lewat menu; tekan lagi untuk melepas. Flag: P Dipilih, X Ditolak; tekan lagi untuk melepas. Tidak memakai L (sudah dipakai RONA untuk Lights out dan KALA untuk putar J/K/L). Angka 1 sampai 9 tanpa Shift tetap milik folder di NATA.
- Pengecualian RONA (pintasan lama yang dipertahankan, di samping pintasan bersama): 1 sampai 5 rating, 6 sampai 9 label, 0 ungu (hanya Library), U melepas penanda. Lihat `foundations/Katalog`.
- Pintasan katalog aktif saat item media dipilih (grid, media bin, filmstrip), tidak di timeline KALA.
- Cocokkan tombol angka lewat `KeyboardEvent.code` (`Digit1`, `Numpad1`), bukan `key`: dengan Shift, `key` berubah menjadi simbol yang berbeda per layout keyboard.
- Warna label katalog (`label-*`) terpisah dari warna folder NATA. Folder hanya untuk mengenali tujuan sortir; label adalah metadata yang dibagi ke tiga app.
- Ikon flag sama di mana pun (chip thumbnail, panel info, segmented, filter): Dipilih = bendera bercentang (`flag-check`), Tanpa flag = bendera outline (`flag`), Ditolak = bendera bersilang (`flag-x`); urutan kiri ke kanan Dipilih, Tanpa flag, Ditolak.
- Tooltip: bintang yang bisa diklik menampilkan nama dan pintasannya (Shift n); chip thumbnail dan chip kompak filmstrip menampilkan tooltip dengan kata yang sama dengan nama aksesibelnya ("Peringkat 4 dari 5", "Label Merah", "Dipilih", "Ditolak"), sehingga ikon flag kecil tidak berdiri tanpa nama.
- Perubahan rating, label, dan flag lewat pintasan tampil instan, tanpa animasi dan tanpa toast.
