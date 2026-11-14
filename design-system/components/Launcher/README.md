# Launcher

Layar pertama tiap app: satu kalimat tujuan, target "Buka folder" berbentuk bingkai logo, dan daftar project terakhir.

## Aturan
- Satu aksi utama: "Buka folder" (sama di tiga app). Target menerima seret folder.
- Sudut target memakai potongan logo app; ini satu-satunya dekorasi di layar ini.
- Tanpa glow radial atau gradient.
- Hint seret hanya untuk pointer halus (`(hover: hover) and (pointer: fine)`). Isi hint per app: NATA tidak menyebut subfolder, RONA dan KALA menyebut "Subfolder hasil sortir ikut terbaca". Tanpa project terakhir, judul "Terakhir dibuka" ikut hilang.
- Seret-lepas: panggil `item.getAsFileSystemHandle()` di dalam event `drop` (handle tidak bisa diambil sesudahnya), minta izin, dan beri toast bila yang dilepas bukan folder.
- Logo di atas adalah `SuiteMark` varian `logo` (tanda + nama app), 40px. h1 halaman tetap ada untuk pembaca layar; judul layar boleh h2 bila app sudah punya h1.
- Layar pendek: target "Buka folder" tidak boleh tersembunyi di bawah lipatan; reset gulungan konten ke atas saat project terbuka.

## Gerak (sama di NATA, RONA, KALA)
- Ini satu-satunya animasi masuk di suite, sekali setiap app dibuka. Logo, judul, kalimat tujuan, target, dan daftar project naik 8px + fade, 360ms `ease-out`, jeda 60ms antar elemen.
- Potongan logo di sudut target "Buka folder" masuk ke tempatnya (420ms, mulai 240ms): satu momen identitas.
- Saat project dibuka, Launcher keluar dengan fade + `scale(0.98)` 200ms, lalu layar kerja tampil tanpa animasi.
- Animasi tidak menahan klik. Kurangi animasi: fade saja.

## Di HP
- Urutan DOM di HP: target "Buka folder" dulu, daftar project terakhir sesudahnya, agar aksi utama tidak terdorong ke bawah daftar. Di desktop daftar boleh di atas target.
- App yang menyimpan project di penyimpanan browser (RONA, KALA di HP) menyembunyikan "Buka folder" dan menampilkan "Proyek baru". Uji pemilih folder Chrome Android dicatat sebagai tugas terpisah.
