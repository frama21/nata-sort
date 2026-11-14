# SuiteSwitcher

Pindah antar app suite dari top bar. Urutan selalu mengikuti alur kerja: Sortir (NATA), Edit foto (RONA), Edit video (KALA).

## Domain
- NATA: https://nata.frama.my.id
- RONA: https://rona.frama.my.id
- KALA: https://kala.frama.my.id

Setiap app punya origin sendiri. Izin folder (File System Access), IndexedDB, dan localStorage tidak terbawa ke app lain. Karena itu tautan membuka app tujuan di tab baru, dan user memilih folder project yang sama di sana; rating, label, flag, dan koleksi terbaca dari `.creative-suite.json` di folder itu.

## Aturan
- Elemen berupa tautan `<a>`, bukan tombol. App aktif ditandai `aria-current="page"` dan permukaan `surface-3`, bukan aksen.
- Tooltip menjelaskan langkah berikutnya: "Buka RONA di tab baru. Pilih folder project yang sama di sana."
- Membuka folder yang sama otomatis butuh mekanisme lintas origin dan dikerjakan di E3-6.
