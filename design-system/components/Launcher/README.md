# Launcher

Layar pertama tiap app: logo, satu kalimat tujuan, bingkai logo tempat "Buka folder" dan seret folder, dan daftar project terakhir.

## Susunan
- Komponen mengikuti lebar wadahnya (container query 800px), bukan lebar layar, jadi sama benar di Storybook, jendela sempit, dan HP.
- **Desktop (wadah di atas 800px):** dua kolom setara dengan jarak 48px, tepi kiri dan kanan rata dengan konten app. Kolom kiri: logo `SuiteMark` varian `logo` 40px, judul "Buka folder untuk mulai", kalimat tujuan app (maksimal 44 karakter per baris), lalu kartu "Terakhir dibuka". Kolom kanan: bingkai "Buka folder" setinggi kolom kiri (minimal 320px). Tanpa project terakhir, kolom kiri berada di tengah tinggi bingkai.
- **HP (wadah 800px ke bawah):** satu kolom, urutan: logo dan judul, bingkai, daftar terakhir. Ubin folder besar di bingkai dihapus di HP (tombol sudah berikon folder); bingkai setinggi isinya, tombol selebar bingkai, judul 24px. Layar sentuh tidak bisa seret-lepas: prop `canDrop` dimatikan, bingkai menjadi garis penuh (bukan putus-putus, karena bukan lagi area lepas) dan petunjuk seret tidak ditampilkan. Bingkai tetap sebagai wadah aksi. Potongan logo menonjol 8px ke kanan: sisakan margin samping app minimal 16px. Aksi utama selalu terlihat tanpa menggulir di layar 360x640.
- Jarak antarblok 24px di HP dan 32px di desktop; isi bingkai ditengah dengan jarak 16px.

## Bingkai "Buka folder"
- Aksi: **Buka folder** (utama) dan **Proyek baru** (`outlined`, ikon plus), berdampingan di desktop dan bertumpuk selebar bingkai di HP. Tombol `canOpenFolder` dan `canCreate` mengatur mana yang tampil: RONA dan KALA menampilkan keduanya (project bisa disimpan di penyimpanan browser), NATA hanya Buka folder karena menyortir folder yang sudah ada. Tanpa pemilih folder (HP untuk RONA dan KALA), "Proyek baru" menjadi aksi utama (`flat`, `accent`), judul berganti "Buat proyek untuk mulai", ubin folder dan petunjuk seret dihapus.
- Bingkai bergaris putus-putus `border-strong` (garis penuh `border` bila `canDrop` mati), sudut 28px (sudut bingkai logo), latar `surface-1`. Isinya, dari atas: ubin folder (64px, hanya desktop dan hanya bila "Buka folder" tersedia; versi proyek baru tanpa ubin), baris tombol aksi (`large`), petunjuk 13px.
- Tombol adalah aksi yang bisa difokus di dalam bingkai; mengetuk area bingkai di luar tombol menjalankan aksi utamanya. Bingkai itu sendiri bukan tombol (menghindari tombol di dalam tombol).
- Sudut kanan atas memakai potongan logo app, seperti logonya: RONA lingkaran, NATA kotak, KALA batang. Potongan diberi cincin warna latar sehingga tampak masuk memotong garis bingkai. Ini satu-satunya dekorasi di layar.
- Saat folder diseret di atasnya: latar `accent-soft`, garis menjadi penuh `accent-strong`, petunjuk berganti "Lepaskan untuk membuka folder."
- Hover (pointer halus): latar `surface-2` dan garis sedikit lebih terang. Tanpa glow radial atau gradient.

## Kartu "Terakhir dibuka"
- Kartu `surface-1` bergaris tipis, sudut 12px. Judul 13px di dalam kartu. Tiap project satu baris penuh yang bisa ditekan (tinggi minimal 56px): ubin folder 32px, nama (14px, tebal sedang, terpotong dengan elipsis), keterangan 12px di bawahnya (tanpa kata "Dibuka": "2 jam lalu, 1.284 file", agar tidak terpotong di HP), panah kecil di kanan. Tidak ada tombol "Buka" terpisah.
- Hover: latar `surface-2` dan panah menjadi `fg`. Fokus keyboard: cincin dua lapis di dalam baris.
- Tanpa project terakhir, kartu dan judulnya tidak ditampilkan sama sekali.

## Aturan
- Satu aksi utama per layar: "Buka folder" (sama di tiga app) atau, bila tidak ada pemilih folder, "Proyek baru". Seret folder diterima di bingkai.
- Petunjuk seret hanya di layar yang punya penunjuk: app mematikan `canDrop` di layar sentuh, dan CSS juga menyembunyikannya (`(pointer: coarse) and (hover: none)`). Isi petunjuk per app: NATA tidak menyebut subfolder; RONA dan KALA menyebut "Subfolder hasil sortir ikut terbaca".
- Seret-lepas: panggil `item.getAsFileSystemHandle()` di dalam event `drop` (handle tidak bisa diambil sesudahnya), minta izin, dan beri toast bila yang dilepas bukan folder.
- h1 halaman tetap ada untuk pembaca layar; judul layar boleh h2 bila app sudah punya h1.
- Layar pendek: bingkai tidak boleh tersembunyi di bawah lipatan; reset gulungan konten ke atas saat project terbuka.

## Gerak (sama di NATA, RONA, KALA)
- Ini satu-satunya animasi masuk di suite, sekali setiap app dibuka. Logo, judul, kalimat tujuan, bingkai, dan kartu daftar naik 8px + fade, 360ms `ease-out`, jeda 60ms antar elemen.
- Potongan logo di sudut bingkai masuk ke tempatnya (420ms, mulai 240ms): satu momen identitas.
- Saat project dibuka, Launcher keluar dengan fade + `scale(0.98)` 200ms, lalu layar kerja tampil tanpa animasi.
- Animasi tidak menahan klik. Kurangi animasi: fade saja.
