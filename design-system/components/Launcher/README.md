# Launcher

Layar pertama tiap app: satu kalimat tujuan, target "Buka folder" berbentuk bingkai logo, dan daftar project terakhir.

## Aturan
- Satu aksi utama: "Buka folder" (sama di tiga app). Target menerima seret folder.
- Sudut target memakai potongan logo app; ini satu-satunya dekorasi di layar ini.
- Tanpa glow radial atau gradient.

## Gerak (sama di NATA, RONA, KALA)
- Ini satu-satunya animasi masuk di suite, sekali setiap app dibuka. Logo, judul, kalimat tujuan, target, dan daftar project naik 8px + fade, 360ms `ease-out`, jeda 60ms antar elemen.
- Potongan logo di sudut target "Buka folder" masuk ke tempatnya (420ms, mulai 240ms): satu momen identitas.
- Saat project dibuka, Launcher keluar dengan fade + `scale(0.98)` 200ms, lalu layar kerja tampil tanpa animasi.
- Animasi tidak menahan klik. Kurangi animasi: fade saja.

## Di HP
- App yang menyimpan project di penyimpanan browser (RONA, KALA di HP) menyembunyikan "Buka folder" dan menampilkan "Proyek baru". Uji pemilih folder Chrome Android dicatat sebagai tugas terpisah.
