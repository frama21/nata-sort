# MediaThumbnail

Thumbnail foto atau video dengan tanda katalog dan penanda pilihan.

## Aturan
- Gambar di atas `canvas`, `radius-lg`. Terpilih: garis 2px `--accent-strong` dan SelectionMark.
- Tanda katalog di pojok kanan atas, sejajar dengan tombol centang (24 px) di kiri atas, di atas chip gelap tetap (`brand-ink` 72%) agar terbaca di foto apa pun.
- Tanda katalog selalu satu baris dan tidak pernah menutupi SelectionMark. Bila lebar thumbnail di bawah 120 px (grid kecil, filmstrip), pakai satu chip ringkas (`.cs-thumb-chip[data-compact]`, lihat Filmstrip). Keputusan berdasarkan lebar item itu sendiri (container query), bukan lebar layar.
- **Chip folder NATA** (foto yang sudah disortir): satu-satunya chip di kiri bawah, tinggi 20 px, radius 6 px, latar penuh warna folder (`folder-1` sampai `folder-8`) dengan nama folder 12 px tebal 500 dalam `on-folder` (tinta gelap di tema gelap, putih di tema terang; minimal 4.5:1). Nama dipotong elipsis, nama lengkap di `title`. Nama juga tampil di filmstrip mode Satu (chip menyusut dan nama dipotong elipsis lebih dulu daripada tanda katalog); hanya item di bawah 64 px (filmstrip HP 48 px) yang menampilkan chip berwarna folder tanpa teks, lebar 20 px. Tanpa titik warna di dalamnya.
- **File asli tidak ditemukan** (dipindah atau dihapus di luar app, mis. sortir ulang NATA): gambar cache tetap tampil tetapi diredupkan (opacity 45%), chip peringatan 20 px di pojok kiri atas (ikon `alert` 14 px di chip gelap tanda katalog, warna sama dengan chip lain) dengan `title` dan nama aksesibel "file asli tidak ditemukan". Item tetap bisa dipilih dan dibuka; editor menampilkan pratinjau cache hanya-lihat dan menjelaskan bahwa file asli tidak ditemukan (bukan pesan gagal umum).
- Pilihan berubah instan, tanpa animasi: memilih lewat panah dan pintasan terjadi ratusan kali sehari.
- Nama file di bawah gambar, 12px, dipotong dengan elipsis.
- **Grid NATA (ukuran seragam dan lebih besar):** setiap sel berukuran sama, gambar dipotong ke rasio 3:2 (`object-fit: cover`, tengah), foto tegak maupun mendatar. Jumlah kolom menurut lebar layar: 2 (HP), 3 (>= 640 px), 4 (>= 768 px), 5 (>= 1280 px); jarak 8 px. Sel minimal sekitar 130 px supaya foto terlihat jelas.
- Pointer halus: klik memilih (hanya item itu), Ctrl/⌘ + klik menambah atau melepas, Shift + klik memilih rentang, klik ganda atau Enter membuka.
- Layar sentuh: ketuk membuka; tekan lama masuk mode pilih (lalu ketuk menambah/melepas, bilah aksi pilihan tampil). Tidak ada kotak centang di thumbnail.
- Pengecualian fitur yang sudah ada (NATA grid dan filmstrip): klik membuka, pemilihan lewat tombol centang 24 px di sudut kiri atas thumbnail (Button `plain` ikon `check`, muncul saat hover/fokus dan selalu tampil bila terpilih; terpilih isian `accent-strong`). Ctrl/Shift + klik tetap memilih. App yang sudah memakai pola ini mempertahankannya.

## Media Bin KALA
- Kartu aset (grid dan list) memakai tanda katalog di atas: chip di pojok kiri bawah thumbnail (grid) atau kolom tanda sebelum ukuran (list). Aset tanpa data katalog tidak menampilkan apa pun.
- Panel info aset (saat satu aset dipilih) memuat kelompok **Katalog** seperti MetadataPanel: Rating (CatalogMarks, bintang bisa diklik), Label (SwatchPicker lima label), Flag (SegmentedControl Tanpa, Dipilih, Ditolak). Diubah dengan mouse atau sentuh; tidak ada pintasan katalog di KALA. Katalog `readonly` atau rusak: kontrol nonaktif.
- Filter jenis yang sudah ada (Semua, Video, Audio, Gambar) tetap; ditambah chip FilterBar **Rating**, **Label**, **Flag** dengan perilaku yang sama dengan NATA (tanpa "Belum disortir"). Urut ditambah **Rating** (tertinggi dulu, lalu nama).
- **Koleksi:** di daftar folder Media Bin, bagian **Koleksi** di bawah folder: satu baris per koleksi katalog (ikon `layers`, nama, jumlah anggota yang ada di project ini), termasuk koleksi folder NATA dan koleksi RONA. Klik baris menampilkan anggotanya. Menu baris (⋮, klik kanan, tekan lama): Ganti nama, Tambah yang dipilih (bila ada pilihan), Hapus (ConfirmDialog). Tombol `+` di judul bagian membuat koleksi (input inline, Enter menyimpan). Saat melihat koleksi, panel info aset punya aksi "Keluarkan dari koleksi". Koleksi baru tidak langsung dibuka. Koleksi tidak memindah atau menyalin file.
- Ganti nama dari menu: menu yang menutup tidak boleh mengambil fokus dari input nama (Base UI `finalFocus`), karena blur input mengakhiri rename.

