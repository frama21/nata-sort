# AppShell

Kerangka layar kerja: TopBar, panel kiri, kanvas, panel kanan, StatusBar.

## Aturan
- Panel `surface-1` dengan garis `border`; kanvas `canvas` netral.
- Di layar sempit panel menjadi sheet bawah; kanvas tetap penuh.
- Isi panel tengah berbeda per app (grid, viewer, timeline), kerangka tetap sama.

## Gerak
- Saat project dibuka (sekali), panel kiri dan kanan masuk dari sisinya: geser 8px + fade, 280ms `ease-out`. Kanvas dan isi tidak beranimasi. Sama di tiga app.
- Saat project ditutup: workspace memudar 200ms `ease-out`, lalu Launcher masuk. Tidak ada `ease-in`.
- Kurangi animasi: fade saja.

## Titik henti tata letak
- Tata letak HP vs desktop ditentukan oleh **lebar** (layar kerja: 720 px; Launcher: container 800 px), bukan oleh `(hover)` atau `(pointer)`. Kemampuan pointer hanya mengatur efek hover, petunjuk seret, dan legenda pintasan. Laptop tanpa mouse atau browser headless pada 1440 px tetap memakai tata letak desktop.
- Tiga lebar: **≥ 1080 px** panel kiri 240 + kanvas + panel kanan 280. **720 sampai 1079 px** panel kiri 240 + kanvas; panel kanan disembunyikan dan dibuka lewat tombol ikon di bilah alat kanvas sebagai panel melayang dari kanan (280 px, di atas kanvas, tanpa scrim, tutup lewat tombol yang sama atau Escape; NATA: buka/tutup lewat item "Tampilkan detail"/"Sembunyikan detail" di menu Bantuan TopBar, tanpa tombol di kanvas). **< 720 px** tata letak HP (panel jadi sheet bawah).
- Kanvas tidak pernah lebih sempit dari 400 px.

## Kolom kanvas
- Atas: baris kepala 40 px di luar kanvas: nama file 14 px 500 (elipsis) dan Badge status (mis. "Belum disortir", format) di kanan; folder tujuan NATA memakai Badge `folder` (latar penuh warna folder). Bukan kartu: tanpa garis bingkai di sekitar viewer.
- Kanvas: latar `canvas`, gambar dipaskan; tanpa sudut membulat dan tanpa garis. Kanvas mengisi seluruh tinggi sisa kolom (juga di HP) dan foto/video selalu di tengah vertikal dan horizontal, berapa pun tinggi layar.
- CanvasToolbar melayang di kanan bawah kanvas; tombol sebelumnya/berikutnya bulat di tepi kiri/kanan (pointer halus).
- Bawah: legenda ShortcutHelp (pointer halus) lalu Filmstrip menempel di dasar kolom.
- Grid: SelectionBar melayang di tengah bawah saat ada pilihan. HP: ActionBar di dasar layar.

## Fitur RONA yang dipertahankan
- RONA memakai aturan lamanya untuk tata letak desktop: lebar >= 1024 px DAN pointer halus; panel kanan mengambang di 1024 sampai 1079 px; selain itu tata letak HP (termasuk tablet sentuh landscape). Aturan lebar 720/1080 berlaku untuk app lain.
- HP Edit: baris alat bergulir (Light sampai Profile) di atas ActionBar, membuka Light langsung; grid ubin tetap lewat "All tools" (RONA tidak memakainya sejak 2026-12-14: baris alat satu-satunya jalan).
