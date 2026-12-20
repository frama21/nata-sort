# Filmstrip

Strip thumbnail mendatar di bawah kanvas (NATA mode Satu, RONA Develop, KALA Media). Untuk berpindah item, bukan memilih.

## Aturan
- Tinggi strip 88 px (item 72 px + padding 8 px), latar `surface-1`, garis atas `border` saja, menempel di dasar kolom kanvas selebar kolom (bukan kotak bergaris dengan sudut). Item rasio 3:2 tinggi 72 px, sudut `radius-md` (8 px), jarak 8 px, gambar `canvas` + garis dalam 1 px `border`.
- **Klik / ketuk pindah ke item** (menjadi item yang dilihat). Tidak ada kotak centang dan tidak ada nomor di atas gambar.
- Pilih banyak (opsional, app yang punya aksi massal seperti RONA Sinkronkan): Ctrl/⌘ + klik dan Shift + klik menambah pilihan; item terpilih bergaris 2 px `border-strong`, item yang dilihat tetap bergaris aksen; aksi untuk pilihan tampil di SelectionBar, bukan pil sendiri. NATA mempertahankan tombol centang per item (pola MediaThumbnail, pengecualian NATA) untuk memilih dari tampilan satu.
- Tombol sembunyikan/tampilkan strip (opsional): Button `text` `small` ikon chevron di kanan atas strip; status diingat per app.
- Item yang sedang dilihat: garis 2 px `--accent-strong` (cincin dalam) dan `aria-selected="true"`. Tanda katalog kecil (bintang, titik label) boleh di pojok kiri bawah, chip folder NATA (latar penuh warna folder dengan nama, lihat MediaThumbnail) juga di kiri bawah.
- Gulir mendatar dengan bilah gulir tipis; item aktif digulir ke tengah saat berpindah. Panah kiri/kanan berpindah item saat strip difokus.
- HP: tinggi 64 px (item 48 px), tanpa bilah gulir terlihat.
- **Pengecualian NATA (item lebih besar):** filmstrip NATA adalah navigasi utama dan foto harus terlihat jelas, jadi tinggi strip 112 px (item 96 px, lebar 144 px rasio 3:2; padding 8 px) dan di HP 72 px (item 64 px, lebar 96 px, padding atas dan bawah 4 px, tombol sembunyi atau tampil berupa lingkaran 28 px di kanan atas strip, melayang 4 px di atas tepi strip (di atas sudut foto) tanpa tinggi sendiri). Item NATA di desktop (144 px) memakai tanda katalog penuh, item HP (96 px) chip ringkas (ambang 120 px tetap). Semua yang lain di atas tetap. Varian: `.cs-strip[data-app="nata"]`.
- Tanda katalog di item di bawah 120 px (termasuk item HP 48 px): satu chip ringkas (`.cs-thumb-chip[data-compact]`, tinggi 16 px, padding 0 4 px, jarak 2 px, teks 10 px) berisi satu bintang 10 px + angka rating, titik label 6 px, dan ikon flag 10 px tanpa kata (kata ada di `aria-label` chip). Tidak pernah lima bintang dan tidak terpotong; data kosong tidak memunculkan chip.

## Fitur RONA yang dipertahankan
- Panah gulir kiri/kanan (Button `text` `small` ikon, di kedua ujung strip, vertikal di tengah) dan pil Sync / Auto sync di strip (selain di SelectionBar).

- **HP, mode Single (2026-12-20):** Filmstrip dan baris sortir satu ketuk tampil bersamaan, Filmstrip tepat di atas baris folder. Pegangan sembunyi/tampil (tinggi 24 px, tombol 64×20 px dengan chevron) ada di atas Filmstrip; saat tersembunyi, kanvas mengisi ruangnya. Tanda katalog thumbnail di kanan atas sejajar tombol centang (lihat MediaThumbnail).
