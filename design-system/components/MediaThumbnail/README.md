# MediaThumbnail

Thumbnail foto atau video dengan tanda katalog dan penanda pilihan.

## Aturan
- Gambar di atas `canvas`, `radius-lg`. Terpilih: garis 2px `--accent-strong` dan SelectionMark.
- Tanda katalog di pojok kiri bawah di atas chip gelap tetap (`brand-ink` 72%) agar terbaca di foto apa pun.
- Tanda katalog selalu satu baris dan tidak pernah menutupi SelectionMark. Bila lebar thumbnail di bawah 120 px (grid kecil, filmstrip), pakai satu chip ringkas (`.cs-thumb-chip[data-compact]`, lihat Filmstrip). Keputusan berdasarkan lebar item itu sendiri (container query), bukan lebar layar.
- Pilihan berubah instan, tanpa animasi: memilih lewat panah dan pintasan terjadi ratusan kali sehari.
- Nama file di bawah gambar, 12px, dipotong dengan elipsis.
- Pointer halus: klik memilih (hanya item itu), Ctrl/⌘ + klik menambah atau melepas, Shift + klik memilih rentang, klik ganda atau Enter membuka.
- Layar sentuh: ketuk membuka; tekan lama masuk mode pilih (lalu ketuk menambah/melepas, bilah aksi pilihan tampil). Tidak ada kotak centang di thumbnail.
- Pengecualian fitur yang sudah ada (NATA grid dan filmstrip): klik membuka, pemilihan lewat tombol centang 24 px di sudut kiri atas thumbnail (Button `plain` ikon `check`, muncul saat hover/fokus dan selalu tampil bila terpilih; terpilih isian `accent-strong`). Ctrl/Shift + klik tetap memilih. App yang sudah memakai pola ini mempertahankannya.
