# TileGrid

Pilih satu dari banyak dengan gambar: preset penyesuaian, look (LUT), transisi, kurva kecepatan, font, gaya teks, animasi teks, gambar dan blur latar (KALA). Grup radio native: panah berpindah pilihan, satu tab stop.

## Bentuk
- Grid 3, 4, atau 5 kolom (jarak 8 px), atau satu baris bergulir menyamping (`columns=0`, tepi memudar 24 px) untuk set panjang ("Ready-made styles", "Curve shapes", "Blur").
- Tile: thumbnail sudut `radius-md` latar `surface-3` rasio 1 (transisi 16 / 10), label 12 px di bawahnya rata tengah, maksimal dua baris.
- Terpilih: cincin 2 px `accent-strong` pada thumbnail, label 500 `fg`; lainnya `fg-muted`. Fokus keyboard: cincin fokus suite. Hover (pointer halus): label `fg`.
- Isi thumbnail milik app: warna/gambar hasil render, sampel "Aa" dalam font atau animasi itu, SpeedGraph mini, sampel transisi berulang (berhenti bila Kurangi animasi aktif). Tile "None": garis miring 1 px `border-strong`. Tile tambah (Import .cube, Add picture): ikon plus 20 px `fg-muted`.
- Tile terpilih boleh punya satu aksi di sudut (KALA: tombol Edit pensil di kurva kecepatan), Button `tonal` `small` ikon.

## Perilaku (fitur yang ada tetap)
- Memilih = terapkan dan satu langkah undo. Galat impor lewat Toast (KALA: lebih dari 8 MB, file rusak, batas tercapai).
- Di RONA HP, galeri yang ditekan untuk diterapkan memakai LookTile (tombol dengan tekan lama untuk hapus); TileGrid untuk pilihan radio.
