# ToolStrip

Bilah alat editor desktop (KALA). Lebar 720 px ke atas; di HP alat yang sama tampil lewat ActionBar bertingkat (lihat ActionBar, "Alat bertingkat").

## Posisi
- Satu baris **datar** selebar kolom kerja, menempel di antara kolom kanvas (di atas) dan timeline (di bawah). Latar `surface-1`, garis 1 px `border` atas dan bawah. Bukan kartu: tanpa sudut, bayangan, atau margin di sekelilingnya.
- Satu baris: 78 px (garis 1 px, padding 4 px, label 16 px, alat 52 px); bila membungkus, tiap baris tambahan 72 px.

## Isi
- Kelompok berurutan, masing-masing berlabel 12 px `fg-muted` sentence case ("Tambah", "Audio", "Teks", "Kanvas") di atas alatnya. Antarkelompok pemisah 1 px `border` setinggi 40 px.
- Alat: ikon 20 px di atas label 12 px, lebar minimal 56 px, tinggi 52 px, sudut `radius-md`, warna `fg-muted`. Hover `surface-3` + `fg`. Alat aktif (panelnya terbuka) `aria-pressed`: ikon dan label `accent-strong`, latar `surface-3`. Nonaktif (proyek baca saja) 40% opasitas.
- Tingkat 2 (submenu atau alat klip terpilih): Button `text` ikon Kembali di awal, lalu pemisah. Esc kembali satu tingkat.
- Petunjuk (opsional) 13 px `fg-muted` di ujung kanan setelah kelompok terakhir.
- Bila tidak muat, alat membungkus ke baris berikutnya (perilaku KALA yang sudah ada); tinggi bilah mengikuti set alat tertinggi agar timeline tidak bergeser saat pilihan berubah. Bilah HP yang memang bergulir menyamping memudar 24 px di tepi yang masih menyembunyikan alat.
- Tooltip tiap alat: label + Kbd pintasan bila ada.
