# Tooltip

Keterangan singkat saat hover atau fokus, dengan ekor yang menunjuk ke pemicunya. Selalu sertakan pintasan bila ada; ini cara utama user belajar pintasan.

## Props
`text`, `kbd`, `side` (`top` bawaan, `right`, `bottom`, `left`), `children` (pemicu). Di app dibangun dengan Base UI Tooltip (Positioner, Popup, Arrow).

## Posisi
- Jarak 8px dari pemicu. Bila sisi yang diminta tidak muat, pindah ke sisi seberang.
- Digeser agar tetap 8px dari tepi layar, atau dari tepi panel/kotak gulir yang memotongnya; ekor tetap menunjuk tengah pemicu.

## Gerak
- Jeda 300ms saat hover (hanya pointer halus); langsung saat fokus keyboard; Escape menutup.
- Tooltip berikutnya dalam 300ms setelah satu tertutup muncul instan, tanpa animasi.
- `opacity` dan `scale(0.96)` dari sisi ekor, `dur-fast` 120ms `ease-out`. Kurangi animasi: fade saja.
- Tidak tampil di layar sentuh; label penting harus ada di UI, bukan hanya di tooltip.

## Kapan wajib
- **Setiap kontrol berbentuk ikon tanpa teks terlihat punya tooltip** berisi namanya (sama dengan `aria-label`) dan Kbd pintasannya bila ada: Button `icon`, pemicu Menu ⋮ dan Bantuan, tombol tutup Dialog/sheet (Kbd `Esc`), centang pilih di thumbnail ("Pilih"/"Batalkan pilihan"), swatch warna (nama warna; label katalog Shift+6..9), bintang rating yang bisa diubah ("3 bintang", Shift+3), tombol sebelumnya/berikutnya (← →), Pengaturan (Ctrl/⌘ ,), hapus pilihan (Esc).
- Kontrol dengan teks terlihat tidak diberi tooltip yang mengulang teksnya.
- Tanpa atribut `title` bawaan browser di samping tooltip (dobel).
