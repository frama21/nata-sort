# SwatchPicker

Pilihan warna dalam grup radio: warna teks, garis, cahaya, bayangan, latar teks (KALA ColorRow), warna latar video (BackgroundColor), titik band HSL dan kanal Graphs.

## Bentuk
- Lingkaran 32 px (titik band/kanal 28 px) dengan target sentuh 44 px, jarak 4 px. Membungkus; varian satu baris bergulir (`scroll`) untuk latar, tepi memudar 24 px.
- Garis dalam 1 px `border` pada tiap lingkaran agar putih dan hitam terlihat di kedua tema.
- Terpilih: cincin dua lapis 2 px `bg` lalu 2 px `fg` (bukan aksen: warna milik materi user tidak boleh bersaing dengan aksen). Tanpa ikon centang di dalam lingkaran. Fokus: cincin fokus suite.
- "Tanpa warna": lingkaran `surface-3` dengan garis miring 1,5 px `danger`. Warna lain: cincin pelangi (conic) membungkus pemilih warna sistem; diterapkan saat pemilih ditutup. Pipet: lingkaran `surface-3` berikon, `aria-pressed` saat aktif, lalu loupe di pratinjau (lihat CanvasGizmo, Loupe).
- Pemisah 1 px `border` setinggi 24 px boleh memisahkan alat (pipet, warna lain) dari palet.

## Perilaku (fitur yang ada tetap)
- Palet dan urutan warna milik app (KALA: 10 warna teks, 20 warna latar). Label aksesibel: nama warna bila app punya, selain itu hex (perilaku KALA saat ini).
