# Menu

Daftar aksi yang muncul dari tombol atau klik kanan (Menu dan ContextMenu).

## Aturan
- Pintasan tampil di kanan dengan Kbd.
- Aksi yang menghapus di paling bawah, warna `danger`, dipisah garis.
- Lapisan memakai `surface-2`, `radius-lg`, `shadow-e1`.

## Gerak
- Terbuka dari pemicunya: `opacity` 0 ke 1 dan `scale(0.95)` ke 1, `transform-origin` di sisi pemicu (Base UI: `var(--transform-origin)`), `dur-base` 180ms `ease-out`. Menutup lewat jalur yang sama.
- Menu yang dibuka dengan pintasan keyboard muncul tanpa animasi.
- Klik di luar atau Escape menutup. Di pointer kasar tinggi item 44px.
