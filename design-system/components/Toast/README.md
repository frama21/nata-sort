# Toast

Kabar singkat setelah aksi, muncul di kanan bawah (desktop) atau atas (mobile).

## Aturan
- Kalimat memakai kata kerja yang sama dengan tombolnya: "Pindahkan" menghasilkan "dipindahkan".
- Aksi yang bisa dibatalkan selalu menawarkan "Urungkan".
- Tanpa emoji.

## Gerak
- Masuk dari bawah dan keluar ke bawah (jalur sama): `opacity` dan `translateY(100%)`, `dur-slow` `ease-out`. Pakai transition, bukan keyframes, agar toast yang dipicu cepat berturut-turut tidak mengulang dari nol.
- Maksimal 3 tampil; hilang sendiri setelah 4 detik. Posisi ditambah `env(safe-area-inset-bottom)`; di ponsel di atas, ditambah `env(safe-area-inset-top)`.
- Aksi lewat pintasan keyboard yang sering (sortir 1 sampai 9 di NATA, rating 0 sampai 5) tidak memunculkan toast; umpan baliknya langsung di item dan status bar.
