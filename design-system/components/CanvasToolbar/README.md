# CanvasToolbar

Bilah alat tampilan kanvas, sama di tiga app (NATA viewer, RONA Develop/Library loupe, KALA preview).

## Aturan
- Satu pil melayang di **kanan bawah kanvas**, 12 px dari tepi (bila kolom kanvas punya baris transport video di bawah area gambar, pil di kanan bawah area gambar, di atas baris transport), latar `surface-2`, garis `border`, sudut `radius-lg`, bayangan `e1`, padding 4 px, tinggi 40 px. Isi Button `text` `small` ikon dengan tooltip (label + Kbd).
- Urutan tetap: [Sebelum/sesudah, layar edit saja] | Perkecil, persen zoom (12 px tabular, lebar 44 px, klik = 100%), Perbesar, Pas layar | [Tampilkan detail, lebar 720 sampai 1079 px saja; NATA tidak memakainya, detail lewat menu Bantuan TopBar]. Pemisah 1 px `border` setinggi 20 px antarkelompok.
- Tombol berpindah foto (sebelumnya/berikutnya) bukan bagian bilah ini: dua tombol bulat 40 px (Button `tonal` `icon`) di tengah tepi kiri dan kanan kanvas, hanya pointer halus; di HP pindah lewat geser dan bilah aksi.
- Tidak ada alat tampilan di TopBar.

## Kanvas tanpa zoom bebas (KALA preview)
- Kelompok zoom diganti satu tombol-menu ukuran: Button `text` `small` berlabel ukuran saat ini ("Pas layar", "50%", "100%") dengan ikon chevron, membuka Menu ukuran preview yang dimiliki app (Pas layar, Penuh, 50%, 100%, ...). Posisi, pil, dan kelompok lain tetap sama.

## Fitur RONA yang dipertahankan
- Pil kedua di kiri bawah kanvas (gaya sama dengan pil kanan): Foto sebelumnya, Foto berikutnya, Rating/label/flag (ikon bintang, membuka Menu). Tombol bulat di tepi kiri/kanan kanvas tetap. Tombol prev/next tidak disembunyikan saat alat crop/heal/mask aktif.
