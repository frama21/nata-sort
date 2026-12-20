# ColorPicker

Pemilih warna custom: area saturasi dan kecerahan, slider hue, chip pratinjau, isian hex, dan pipet. Dipakai sebagai sel terakhir SwatchPicker (palet folder NATA dan baris label katalog); hasilnya selalu hex kanonik `#rrggbb` huruf kecil (`lib/color.ts`).

## Props
- `label`: nama pemilih untuk pembaca layar (`aria-label` grup).
- `value: HexColor`: warna sekarang. Nilai pertama yang terbaca menjadi "warna awal".
- `onChange?(hex)`: langsung selama digeser atau diketik, untuk pratinjau. Jangan simpan dari sini.
- `onCommit(hex)`: sekali per tindakan (lepas pointer, Enter, hasil pipet, klik warna awal, atau blur setelah mengubah lewat keyboard). Simpan dari sini.
- `onCancel?()`: Escape. Pemilik menutup; warna yang sudah disimpan (`onCommit`) tetap, hanya pratinjau yang belum disimpan dibuang. Mengembalikan ke warna awal adalah tombol terpisah: setengah kiri chip.
- Dikendalikan pemilik. Tanpa popover di dalam komponen: pemilik yang menempatkan kartunya. Warna yang belum di-commit saat pemilik menutup ikut disimpan pemilik (SwatchPicker melakukannya).

## Bentuk
- Kartu 232 px, `surface-2` (permukaan kontrol dan menu), garis 1 px `border`, radius 8, padding 12; tanpa bayangan sendiri (popover pemilik yang memberi `shadow-e1`). Hanya token suite; satu-satunya warna lepas adalah pilihan user, rel hue (hue tetap), putih dan hitam area, dan cincin jempol.
- **Area saturasi dan kecerahan**: tinggi 132 px, radius 6, kiri putih ke kanan hue penuh, atas ke bawah gelap. Lebarnya mengisi kartu (206 px, bukan 232: kartu 232 sudah termasuk padding).
- **Hue**: rel 12 px berwarna pelangi.
- **Jempol** (area dan hue): lingkaran 16 px, cincin putih 2 px dengan garis gelap tipis di luar dan dalam, terbaca di warna apa pun; isinya warna yang dipilih. 24 px di pointer kasar.
- **Baris bawah**: chip pratinjau dua setengah (kiri warna awal, kanan warna sekarang; setengah kiri bisa diklik untuk kembali ke warna awal, jadi tidak ada tombol reset), isian hex monospace dengan garis bawah, dan tombol pipet hanya bila `"EyeDropper" in window`.
- Kartu tidak memuat judul atau tombol Simpan: simpan terjadi lewat commit. Judul dan tombol Kembali ada di **header popover pemilik**, bukan di kartu: baris `ChevronLeft` "Kembali ke palet" lalu judul `text-sm` medium. Popover folder NATA memakai "Warna custom"; popover label katalog (sel pelangi SwatchPicker, di panel Katalog, baris tanda HP) memakai "Warna label custom". Kembali menutup popover dan menyimpan warna yang baru dipratinjau; fokus kembali ke sel pelangi.

## Perilaku
- Pratinjau langsung saat menyeret; satu commit saat pointer dilepas. Tidak ada commit per gerakan.
- Isian hex: terima 3 atau 6 digit, dengan atau tanpa `#`, huruf besar atau kecil, tempel (lewat `parseHex`). Digit yang valid langsung jadi pratinjau; Enter men-commit. Hex salah (karakter bukan hex, lebih dari 6 digit, atau Enter pada isian yang belum lengkap): garis bawah `danger` 2 px dan teks "Hex tidak valid" dengan ikon; warna valid terakhir **tidak** ditimpa. Hex yang baru setengah diketik ("#ab") belum dianggap salah. Blur mengembalikan isian ke hex sekarang.
- Pipet: hasilnya langsung dipakai dan di-commit; membatalkan pipet tidak mengubah apa pun.
- Abu-abu dan hitam tidak punya hue: hue terakhir dipertahankan, slider tidak melompat ke 0.
- Escape di mana pun di kartu memanggil `onCancel` (dan menandai event `defaultPrevented`, supaya popover pemilik tahu Escape itu sudah dipakai).

## Aksesibilitas
- Area: `role="slider"` dengan `aria-roledescription="2D slider"`, `aria-valuenow` saturasi, `aria-valuetext` "Saturasi 80%, kecerahan 60%". Panah 1 %, Shift + panah 10 %, PageUp dan PageDown kecerahan 10 %, Home dan End saturasi 0 dan 100 %, Enter men-commit.
- Hue: `role="slider"`, `aria-label="Hue"`, `aria-valuemin` 0, `aria-valuemax` 360, `aria-valuenow`, `aria-valuetext` "120°". Panah 1°, Shift + panah 10°, Home 0, End 360.
- Perubahan lewat keyboard di-commit saat Enter atau saat fokus keluar dari slider.
- Grup `role="group"` bernama `label`; chip memuat kedua hex di nama aksesibelnya; setengah kiri chip adalah tombol "Kembalikan ke warna awal"; pesan hex salah ada di wilayah `aria-live="polite"` dan dihubungkan ke isian lewat `aria-describedby`.
- Fokus memakai cincin fokus suite (dua lapis). Target 44 px di pointer kasar (rel hue dan isian 44 px, tombol pipet 44 px, jempol 24 px). `prefers-reduced-motion` dan Kurangi animasi mematikan transisi. Teks lolos 4,5:1 di kedua tema (`fg` dan `danger` di `surface-2`).
- Pointer: capture, `touch-action: none` di area dan rel supaya menyeret tidak menggulir halaman.

## Yang tidak boleh berubah
- Hasil selalu `#rrggbb` kanonik huruf kecil; app tidak menyimpan bentuk lain.
- Satu commit per tindakan; `onChange` hanya untuk pratinjau.
- Hex yang salah tidak pernah menimpa warna valid terakhir.
- Pipet hanya tampil bila peramban mendukungnya; tidak ada pengganti buatan.
- Komponen tidak punya popover sendiri dan tidak bersarang di popover lain.
