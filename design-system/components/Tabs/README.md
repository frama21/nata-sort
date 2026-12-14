# Tabs

Tab untuk berpindah antar panel di area yang sama.

## Aturan
- Garis aktif 2px memakai `--accent-strong`. Teks aktif `fg`, lainnya `fg-muted`.
- Nama tab satu atau dua kata, sentence case. Panah kiri dan kanan berpindah tab.

## Gerak
Satu garis yang bergeser ke tab aktif (`translateX` + `scaleX`), `dur-base` `ease-in-out`. Kurangi animasi: pindah instan.

## Varian chip
- Untuk tab di dalam panel sempit dan sheet HP (RONA: tab isi mask Light/Color/Effects/Shape, Presets/LUT/History, folder preset). Pil 28 px (44 px di pointer kasar), padding 12 px, garis 1 px `border`, teks 13 px 500 `fg-muted`.
- Terpilih: latar dan garis `surface-3`, teks `fg`. Bukan aksen (aksen hanya untuk pilihan materi).
- Satu baris bergulir menyamping tanpa scrollbar; tab terpilih digulir ke tampilan dengan jarak tepi 8 px sehingga pil pertama dan terakhir tidak pernah terpotong.
- Tepi yang masih menyembunyikan tab memudar 24 px (sama dengan ToolStrip HP), supaya terlihat bahwa baris bisa digulir. Berlaku juga untuk baris tab mendatar SettingsDialog di HP. Pengecualian: baris alat Edit Develop HP RONA (Light, Color, Effects, …) tanpa pudar tepi, alat 40 px (keputusan user 2026-12-13, kembali ke bentuk sebelum perapian UI).
- Dua baris chip bertumpuk (bagian, lalu folder) boleh; jarak antarbaris 8 px.
- Pengecualian padat (RONA sheet Develop HP, aturan "space-first" yang sudah ada): chip 32 px dan teks 12 px di pointer kasar. Masih di atas target minimal WCAG 2.5.8 (24 px). App lain memakai 44 px.
