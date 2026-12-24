# SwatchPicker

Pilihan warna dalam grup radio: warna teks, garis, cahaya, bayangan, latar teks (KALA ColorRow), warna latar video (BackgroundColor), titik band HSL dan kanal Graphs.

## Bentuk
- Lingkaran 32 px (titik band/kanal 28 px) dengan target sentuh 44 px, jarak 4 px. Membungkus; varian satu baris bergulir (`scroll`) untuk latar, tepi memudar 24 px.
- Garis dalam 1 px `border` pada tiap lingkaran agar putih dan hitam terlihat di kedua tema.
- Terpilih: cincin dua lapis 2 px `bg` lalu 2 px `fg` (bukan aksen: warna milik materi user tidak boleh bersaing dengan aksen). Tanpa ikon centang di dalam lingkaran. Fokus: cincin fokus suite.
- "Tanpa warna": lingkaran `surface-3` dengan garis miring 1,5 px `danger`. Pipet: lingkaran `surface-3` berikon, `aria-pressed` saat aktif, lalu loupe di pratinjau (lihat CanvasGizmo, Loupe).
- **Sel warna custom** (`custom`, selalu sel terakhir): cincin pelangi (conic) tebal 5 px dengan plus kecil di tengah, 32 px (target 44 px). Setelah user memilih warna custom, lingkarannya **berisi** warna itu, cincin pelanginya menipis menjadi 2 px, dan sel mendapat cincin terpilih (2 px `bg` lalu 2 px `fg`) seperti preset. Preset yang kebetulan sama dengan hex itu yang tampil terpilih, bukan sel custom. Pemilih sistem (`<input type="color">`) tidak dipakai lagi.
- **Ringkas** (`compact`, baris Label katalog di panel info dan bilah penanda): lingkaran 22 px, jarak 8 px, selalu satu baris yang tersebar rata selebar kolom (tidak membungkus; tujuh sel muat di panel 240 px), cincin pelangi 4 px; target sentuh tidak membesar.
- Pemisah 1 px `border` setinggi 24 px boleh memisahkan alat (pipet, warna custom) dari palet.

## Warna custom
- Klik sel membuka ColorPicker. Fokus pindah ke area warna; Escape menutup dan membuang hanya pratinjau yang belum disimpan (warna yang sudah disimpan lewat lepas pointer, Enter, atau pipet tetap), fokus kembali ke sel.
- **Baris label** (`customView="popover"`, bawaan): kartu ColorPicker menempel di sel dan membuka ke bawah; rata kanan bila tidak muat ke kanan, di atas sel bila tidak muat ke bawah. Klik di luar menutup.
- **Palet folder** (`customView="replace"`, `columns={4}`): sel custom mengganti grid di dalam popover pemilik dengan header kecil (tombol panah Kembali, "Warna custom") dan ColorPicker. Tidak ada popover bersarang. Kembali menyimpan warna dan memulihkan grid; Escape kembali ke grid (warna yang sudah disimpan tetap); Escape kedua menutup popover pemilik.
- Selama menyeret sel custom ikut berwarna (pratinjau); `onChange` baru dipanggil saat commit (lepas pointer, Enter, pipet) atau saat ditutup dengan warna yang belum di-commit. Memilih preset tidak membuka apa pun.
- Palet folder: tujuh preset (`folder-1` sampai `folder-7`) dan sel custom, grid 4 x 2, jarak 4 px; panah kiri dan kanan memindah satu sel, atas dan bawah satu baris (4 kolom), seperti radio. `folder-8` tidak ditawarkan (hanya project lama).
- Baris label katalog: "Tanpa warna", lima preset, sel custom.
- Nilai custom selalu hex kanonik `#rrggbb` huruf kecil (`lib/color.ts`); label aksesibel sel: "Warna custom #14b8a6".

## Perilaku (fitur yang ada tetap)
- Palet dan urutan warna milik app (KALA: 10 warna teks, 20 warna latar). Label aksesibel: nama warna bila app punya, selain itu hex (perilaku KALA saat ini).
