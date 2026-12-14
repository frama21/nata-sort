# ShortcutHelp

Pintasan keyboard yang terlihat di layar kerja dan di panduan lengkap, bukan hanya tersembunyi di Pengaturan. User belajar tanpa diberi tahu. Dua bentuk dari satu komponen.

## Bentuk
- **Legenda ringkas** (`items`): satu baris di bawah kanvas; bila kolom kanvas terlalu sempit untuk semua butir, legenda membungkus ke baris kedua (butir dan teks tidak dikurangi atau dipendekkan), tetap datar tanpa kotak. Tiap butir: tombol lalu nama aksi. Maksimal 6 pintasan paling penting untuk layar itu; jarak antarbutir 24px, jarak tombol ke nama aksinya 8px, rentang ditulis ringkas "1 – 9".
- **Panduan berkelompok** (`groups`, dengan `title` dan `hint`): untuk dialog yang dibuka lewat `?` dan bagian Pintasan di Pengaturan. Kelompok disusun dalam kolom (satu kolom di bawah 640px). Tiap kelompok berjudul dengan garis di bawahnya. Tiap baris: nama aksi di kiri (kata kerja di depan), tombol di kanan rata, garis tipis antarbaris, keterangan satu kalimat 12px di bawah nama aksi bila perlu. Ukuran: judul kelompok 14 px 600 `fg` dengan garis `border` di bawahnya, jarak antar kelompok 24 px; baris minimal 36 px (padding vertikal 8 px), garis antarbaris `border` 60 %, tanpa garis di baris terakhir. RONA (keputusan user 2026-12-14): konteks (Develop, Library) dan tanda "custom" di baris keterangan 12 px di bawah nama aksi, bukan di sebelahnya; tombol saklar pintasan satu tombol di atas daftar, dipisah garis.

## Menulis tombol
- `keys` adalah kombinasi yang ditekan bersamaan, urut: `["Shift", "1"]` tampil Shift + 1 dengan tanda tambah redup di antaranya.
- `to` menutup rentang: `keys: ["Shift","1"]`, `to: ["5"]` tampil "Shift + 1 sampai 5".
- `or` untuk dua tombol yang melakukan aksi sama: `keys: ["←"]`, `or: ["→"]` tampil "← atau →".
- `"Mod"` tampil Ctrl di Windows dan Linux, ⌘ di Mac. Jangan menulis Ctrl langsung.
- Nama tombol dalam bahasa UI: "Spasi", "Esc", "Shift". Satu tombol satu elemen; jangan menulis "Shift 1" dalam satu Kbd.

## Aturan isi
- Kelompok menurut tujuan user, bukan menurut tombol: Sortir, Rating dan label, Navigasi, Umum. Urutan dari yang paling sering dipakai.
- Daftar sama di tiga app untuk aksi yang sama (Urungkan, Rating, Label, Dipilih, Ditolak); katalog memakai Shift 1 sampai 5, Shift 6 sampai 9, P, X. RONA juga mendaftar pintasan lamanya (angka tanpa Shift, 0 ungu, U) di panduan berkelompok; legenda ringkas tetap memakai bentuk bersama.
- Kelompok Umum selalu memuat `?` (buka panduan) dan Pengaturan.
- Tidak ada pintasan yang hanya hidup di panduan: bila ada di daftar, harus berfungsi.

## Aturan tampil
- Legenda tampil di bawah kanvas di desktop; bisa disembunyikan lewat tombol `x` (Button `text` `small`, label "Sembunyikan petunjuk pintasan") di ujung kanan legenda, sama dengan mematikan "Tampilkan petunjuk pintasan" di Pengaturan > Tampilan; ingat pilihan user per app.
- Hanya untuk layar dengan keyboard. Legenda disembunyikan saat pointer utama kasar dan tanpa hover (`(pointer: coarse) and (hover: none)`, yaitu layar sentuh); NATA juga menyembunyikannya di bawah 1080 px (tanpa tata letak tiga kolom) walau ada keyboard; RONA menyembunyikannya di seluruh tata letak HP (varian `max-md`: di bawah 1024 px atau tanpa pointer halus), juga di jendela desktop yang sempit (2026-12-13); lingkungan tanpa perangkat penunjuk, seperti browser headless, tetap menampilkannya. Pengaturan pengaturan "Tampilkan petunjuk pintasan" ikut disembunyikan, karena di HP tidak ada keyboard.
- Panduan berkelompok dibuka user sendiri (tombol `?`), jadi tidak digerbang pointer; tetap tidak ditawarkan di HP.
