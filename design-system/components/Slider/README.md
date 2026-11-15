# Slider

Pengatur nilai kontinu dengan label dan nilai tabular di kanan.

## Aturan
- Nilai selalu tampil dan bisa diketik lewat NumberField bila presisi penting.
- Klik ganda mengembalikan ke nilai awal.
- Isian trek memakai `--accent-strong`; thumb netral `fg`.
- KALA punya slider khusus (wheel, scrub, centered) yang tetap per app tapi memakai token yang sama.

## Slider penyesuaian (panel edit RONA, Inspector KALA)
- Baris: label 14 px 500 kiri, nilai 13 px tabular `fg-muted` kanan (bisa diketik: klik nilai menjadi NumberField kecil), trek 2 px di bawahnya selebar baris; tinggi baris 48 px, jarak antarbaris 0 (dibedakan oleh jarak label ke trek 4 px dan padding baris 8 px).
- Bipolar (mis. Eksposur −5..+5, Kontras −100..+100): isian aksen dari titik nol ke nilai, nilai positif bertanda "+", titik nol diberi tanda centang 1 px `border-strong` di trek. Satu arah (0..100): isian dari kiri.
- Klik ganda pada trek atau label mengembalikan ke nilai awal. Panah kiri/kanan langkah kecil, Shift + panah langkah besar.
- Thumb netral `fg` dengan cincin `bg`; tanpa warna aksen di thumb.

### Reset dan trek fungsional
- Reset satu slider: klik ganda pada slider atau nilainya, dan tombol reset kecil (Button `text` `small` ikon, 24 px) yang muncul di kiri nilai hanya saat nilai berubah dari bawaan. Reset satu bagian lewat aksi ikon di kepala Accordion.
- Slider yang nilainya berupa warna (Suhu, Tint, Hue) memakai trek gradien fungsional selebar trek, tanpa isian aksen; thumb tetap netral.
