# ActionBar

Bilah aksi bawah di HP (lebar < 720 px), sama di tiga app. Pengganti alat tengah TopBar, CanvasToolbar, dan SelectionBar di HP.

## Aturan
- Menempel di dasar layar, tinggi 56 px + `env(safe-area-inset-bottom)`, latar `surface-1`, garis atas `border`.
- 2 sampai 4 aksi, lebar sama rata; tiap aksi ikon 20 px di atas label 12 px, area sentuh minimal 44 px. Paling banyak satu aksi utama: ikon dan label `--accent-strong`; lainnya `fg-muted`, menjadi `fg` saat ditekan.
- Toast dan sheet menempel naik di atas bilah ini (README Toast).
- Dengan pilihan aktif (mode pilih), isi berganti: "N terpilih", aksi pilihan, dan Batalkan.

## Alat bertingkat (layar edit HP: RONA Develop, KALA editor)
- ActionBar tetap 2 sampai 4 item: tiap item adalah **kategori alat** (mis. RONA Edit, Masker, Preset, Potong; KALA Edit, Audio, Teks, Efek), bukan alat satuan. Item aktif: ikon + label `--accent-strong`.
- Mengetuk kategori membuka sheet menempel (README Dialog, maks 40dvh) berisi **grid ubin alat**: ubin 72 x 64 px, ikon 24 px di atas label 12 px (dua baris maks, elipsis), sudut `radius-md`, latar `surface-2`, terpilih `surface-3` + garis 2 px `--accent-strong`; 4 kolom di 390 px, jarak 8 px, padding 16 px. Memilih alat mengganti isi sheet dengan kontrol alat itu (slider, pilihan) dan tombol kembali di kepala sheet.
- Tidak ada baris alat bergulir mendatar di atas ActionBar dan tidak ada efek kaca/blur.
