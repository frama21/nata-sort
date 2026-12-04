# PanelHeader

Kepala sub-halaman panel (KALA: HSL, Graphs, Colour wheels, Look), bar sheet menempel di HP (DockFrame), dan kepala Inspector desktop. Plus `PanelBar` untuk bar aksi di kaki panel.

## Bentuk
- Tinggi 48 px, grid tiga kolom `minmax(max-content, 1fr) auto minmax(max-content, 1fr)` dengan jarak minimal 8 px (judul di tengah bila muat; di panel sempit judul bergeser, tidak pernah menempel ke tombol dan label Reset tidak dipendekkan): slot kiri (aksi bagian: Reset, Apply to all, sebagai Button `text` `small`), judul 14 px 600 di tengah, kanan Kembali (ikon chevron) atau Selesai (ikon centang). Tombol ikon ukuran sentuh di pointer kasar.
- Sheet HP: bar di bawah sheet, kecuali teks (di atas, agar tidak tertutup keyboard). Inspector desktop: Kembali di kiri, Selesai di kanan, judul rata kiri setelah Kembali.
- `PanelBar`: baris flex membungkus, jarak 8 px, padding atas 8 px, garis atas 1 px `border`.

## Perilaku (fitur yang ada tetap)
- Centang sheet hanya menutup; perubahan sudah diterapkan langsung. Escape: kembali satu halaman, atau menutup di halaman utama.
- Reset bagian membuka ConfirmDialog bila app memintanya (KALA: "Reset adjustments"); Reset lain langsung. Label aria persis milik app ("Reset HSL", "Reset graphs", "Reset wheels").
- Ukuran sheet mengikuti app (KALA SHEET_SIZES: fit/slim/compact sampai 40dvh, medium, tall); lihat Dialog, Sheet menempel.
