# PanelSection

Bagian di panel samping kiri atau kanan layar kerja (Folder sortir, Info foto, Log terbaru, Statistik, Media bin, Inspector). Sama di tiga app.

## Aturan
- **Panel datar.** Panel samping berlatar `surface-1`; bagian-bagiannya tidak dibungkus kartu (tanpa kotak bergaris di dalam panel). Antarbagian dipisah garis 1 px `border` penuh selebar panel.
- Kepala: ikon 16 px `fg-muted`, judul 14 px berat 500 `fg`, keterangan opsional 12 px `fg-muted` di bawah judul, isi kanan opsional (Badge hitungan, persen tabular 12 px, atau satu Button `text` `small` ikon). Tinggi kepala minimal 40 px.
- Padding bagian 12 px atas-bawah, 16 px samping; jarak kepala ke isi 8 px; isi memakai komponen DS (Input, SegmentedControl, MetadataPanel, Progress, daftar Menu item).
- Panel yang bergulir menyisakan ruang scrollbar di **dua sisi** (`scrollbar-gutter: stable both-edges`), bukan hanya kanan: isi tetap di tengah panel, jarak kiri dan kanan sama, dan tidak bergeser saat scrollbar muncul.
- Lebar panel: kiri 240 px, kanan 280 px di desktop; di HP panel menjadi sheet bawah menempel (README Dialog).
- Kosong: satu kalimat `fg-muted` 13 px rata tengah di isi bagian, tanpa ilustrasi.

## Isi umum
- **Statistik**: Progress (label + persen) lalu `KeyValue` (Total, Tersortir, Sisa) dengan angka tabular. Tanpa ubin angka bergaris dan tanpa baris status tambahan.
- **Log terbaru**: daftar maks 3 baris, tiap baris ikon 16 `fg-muted` + kalimat 13 px ("12 foto dipindahkan ke Ceremony") + waktu 12 px `fg-muted` di kanan; baris dipisah garis `border`. Kosong: satu kalimat rata tengah. **NATA (2026-12-20):** tiap baris dua baris teks: nama berkas 13 px tebal (elipsis) lalu tujuan di bawahnya 13 px `fg-muted`, hanya "ke Good" tanpa kata kerja (ikon centang = disalin, gunting = dipindah, X = gagal; ikon punya nama aksesibel); gagal: pesan galat di baris kedua. Waktu tetap di kanan, sejajar tengah baris.
- **Daftar folder/aset**: baris Menu item (ikon, nama, Kbd atau hitungan di kanan), terpilih `surface-3`.
- **Folder sortir NATA**: baris 40 px, kiri ke kanan: kotak warna 14 px rasio 1:1 dengan sudut 3 px (`folder-1` sampai `folder-7`, urut saat dibuat; atau warna custom `#rrggbb`; `folder-8` hanya dibaca dari project lama), nama 14 px (elipsis, mendapat sisa lebar), hitungan 12 px tabular `fg-muted`, Kbd pintasan, lalu tombol menu ⋮ (Button `text` `small`, ikon `more`) berisi Ganti pintasan, Ganti warna, Hapus; Kbd pintasan juga bisa diklik untuk merekam tombol baru (petunjuk "Klik lencana untuk mengatur pintasan" saat folder belum berpintasan) (danger, terakhir, lewat ConfirmDialog). Tanpa Ganti nama (nama = nama folder di disk). "Ganti warna" membuka popover kecil yang menempel di tombol ⋮ (bukan Dialog): SwatchPicker `columns={4}` berisi 7 preset (`folder-1` sampai `folder-7`) dan satu sel custom sebagai sel kedelapan, grid 4 x 2 (tidak ada lagi preset abu-abu), lingkaran 32 px bertarget 44 px, terpilih bercincin dua lapis seperti SwatchPicker (tanpa centang), panah kiri, kanan, atas, dan bawah memindah pilihan, Escape menutup. Memilih preset menutup popover. Sel custom **mengganti grid** di popover yang sama dengan header kecil (tombol panah Kembali dan "Warna custom") dan ColorPicker, tanpa popover bersarang; Kembali menyimpan dan memulihkan grid, Escape mengembalikan warna awal dan kembali ke grid, Escape kedua menutup popover. Tidak ada tombol lain di baris; klik baris = sortir foto aktif ke folder itu. Panel 240 px harus memuat nama minimal 12 karakter.
- Tombol aksi di bawah daftar (Urungkan, Belum disortir) berdampingan sama lebar, Button `outlined` `small`.

## Terkunci sementara
- Dipakai saat isi panel belum boleh diubah karena sumbernya belum siap (RONA: RAW dibuka pertama kali, yang tampil baru pratinjau JPEG kamera; edit menunggu sumber linear, ADR-0050 RONA).
- Seluruh panel `inert` (tidak bisa diklik, difokus, atau diubah lewat keyboard) dan diredupkan ke opacity 0,5, sama dengan kontrol nonaktif lain (Input, NumberField, Checkbox). Masuk dan keluar dengan fade `dur-base`; tanpa gerak.
- Tanpa spinner, teks, atau lapisan tambahan di panel: status dibaca di penampil ("Preview — loading the RAW…"). Nilai tetap tampil.
- Kembali normal sendiri begitu sumber siap; pengguna tidak perlu melakukan apa pun.
