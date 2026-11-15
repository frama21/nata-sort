# ToolStrip

Bilah alat editor desktop (KALA). Lebar 720 px ke atas; di HP alat yang sama tampil lewat ActionBar bertingkat (lihat ActionBar, "Alat bertingkat").

## Posisi
- Satu baris **datar** selebar kolom kerja, menempel di antara kolom kanvas (di atas) dan timeline (di bawah). Latar `surface-1`, garis 1 px `border` atas dan bawah. Bukan kartu: tanpa sudut, bayangan, atau margin di sekelilingnya.
- Tinggi tetap 78 px (garis 1 px, padding 4 px, label 16 px, alat 52 px) di semua tingkat, sehingga timeline tidak bergeser saat pilihan berubah.

## Isi
- Kelompok berurutan, masing-masing berlabel 12 px `fg-muted` sentence case ("Tambah", "Audio", "Teks", "Kanvas") di atas alatnya. Antarkelompok pemisah 1 px `border` setinggi 40 px.
- Alat: ikon 20 px di atas label 12 px, lebar minimal 56 px, tinggi 52 px, sudut `radius-md`, warna `fg-muted`. Hover `surface-3` + `fg`. Alat aktif (panelnya terbuka) `aria-pressed`: ikon dan label `accent-strong`, latar `surface-3`. Nonaktif (proyek baca saja) 40% opasitas.
- Tingkat 2 (submenu atau alat klip terpilih): Button `text` ikon Kembali di awal, lalu pemisah. Esc kembali satu tingkat.
- Petunjuk (opsional) 13 px `fg-muted` di ujung kanan setelah kelompok terakhir.
- Bila tidak muat, baris bergulir menyamping; tepi yang masih menyembunyikan alat memudar 24 px. Tidak membungkus ke baris kedua.
- Tooltip tiap alat: label + Kbd pintasan bila ada.
