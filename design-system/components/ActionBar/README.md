# ActionBar

Bilah aksi bawah di HP (lebar < 720 px), sama di tiga app. Pengganti alat tengah TopBar, CanvasToolbar, dan SelectionBar di HP.

## Aturan
- Menempel di dasar layar, tinggi 56 px + `env(safe-area-inset-bottom)`, latar `surface-1`, garis atas `border`.
- 2 sampai 4 aksi, lebar sama rata; tiap aksi ikon 20 px di atas label 12 px, area sentuh minimal 44 px. Paling banyak satu aksi utama: ikon dan label `--accent-strong`; lainnya `fg-muted`, menjadi `fg` saat ditekan.
- Toast dan sheet menempel naik di atas bilah ini (README Toast).
- Dengan pilihan aktif (mode pilih), isi berganti: "N terpilih", aksi pilihan, dan Batalkan.

## Alat bertingkat (layar edit HP: RONA Develop, KALA editor)
- ActionBar tetap 2 sampai 4 item: tiap item adalah **kategori alat** (mis. RONA Edit, Masker, Preset, Potong; KALA Edit, Audio, Teks, Efek), bukan alat satuan. Item aktif: ikon + label `--accent-strong`. **RONA Develop HP (keputusan user 2026-12-14, gaya 14 November):** item tidak selebar rata tetapi satu kelompok di tengah (jarak 4 px, bergulir bila tak muat); tiap item ikon 16 px di atas label 12 px, 56 x 44 px, bar 48 px; selama ada panel terbuka label memudar dan item menjadi kotak ikon 36 px (bar 40 px, label tetap `aria-label` dan `title`), sehingga foto mendapat ruang; satu sorotan `surface-hover` radius `md` bergeser ke item aktif, item aktif `fg` (bukan `accent-strong`), lainnya `fg-muted`.
- Mengetuk kategori membuka sheet menempel (README Dialog, maks 40dvh) berisi **grid ubin alat**: ubin 72 x 64 px, ikon 24 px di atas label 12 px (dua baris maks, elipsis), sudut `radius-md`, latar `surface-2`, terpilih `surface-3` + garis 2 px `--accent-strong`; 4 kolom di 390 px, jarak 8 px, padding 16 px. Memilih alat mengganti isi sheet dengan kontrol alat itu (slider, pilihan) dan tombol kembali di kepala sheet. RONA Develop HP tidak memakai grid ubin ini (keputusan user 2026-12-14); kategori Edit langsung membuka baris alat.
- Tidak ada efek kaca/blur.
- App yang sudah punya navigasi alat bertingkat sendiri (KALA editor HP: baris alat di bawah timeline dengan tombol Kembali di awal, submenu Kecepatan/Transformasi/Teks, baris Latar, aturan alat yang tampil per pilihan) **mempertahankan struktur dan perilakunya**; hanya tampilannya mengikuti ToolStrip: alat ikon 20 px di atas label 12 px, min 56 x 52 px, aktif `accent-strong` + `surface-3`, Kembali Button `text` ikon, baris datar `surface-1` bergulir mendatar dengan pudar 24 px di tepi yang masih menyembunyikan alat.

## Sortir satu ketuk (NATA HP)
- Urutan ActionBar NATA, kiri ke kanan: Sebelumnya, **Sortir** (utama), Grid/Satu (ganti tampilan), Berikutnya. Ganti tampilan hanya ada di sini di HP; di desktop di alat tengah TopBar, tidak ada tombol Satu/Grid kedua di kanvas. Kanvas NATA tidak punya baris alat di atas progress, di HP maupun desktop: tanpa Pilih belum disortir, Folder, Info, dan tanpa "N terpilih / Hapus pilihan" (jumlah terpilih ada di StatusBar dan SelectionBar/ActionBar pilihan; Escape melepas pilihan). Di HP folder dibuka dan ditutup lewat Sortir (sheet menempel rapat di atas bilah, README Dialog); di bawah 1080 px detail foto lewat item "Tampilkan detail" di menu Bantuan TopBar.
- Mode sortir NATA mempertahankan satu tombol per folder di atas ActionBar: baris datar `surface-1` berupa carousel mendatar berapa pun jumlah folder (geser satu jari, snap ke awal tombol, tanpa scrollbar, overscroll tertahan, tombol tidak menyusut; nama maks 128 px dengan elipsis), tombol tinggi 44 px, kotak warna folder 10 px (1:1, sudut 2 px) + nama 14 px + ikon Salin/Pindah 16 px, Button `tonal`. Tanpa folder: teks 13 px `fg-muted` "Tambah folder untuk mulai menyortir" dengan Button `text` Tambah folder.
