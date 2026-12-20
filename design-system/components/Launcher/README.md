# Launcher

Layar pertama tiap app: logo, satu kalimat tujuan, bingkai logo tempat "Buka folder" dan seret folder, dan daftar project terakhir.

## Posisi di layar (sama di tiga app)
- Launcher berada **di tengah layar, vertikal dan horizontal**, di dalam area di bawah bilah atas. Bukan di atas, bukan dekat footer: tinggi layar dibagi rata di atas dan di bawah blok Launcher.
- Footer (kalimat privasi, Tentang, versi) rata tengah dengan pemisah titik `·`, **menempel di dasar layar**, terpisah dari blok Launcher (bukan tepat di bawah bingkai). Di layar lebar satu baris; di bawah 560px kalimat privasi sebaris sendiri dan `Tentang · versi` di baris bawahnya. Di layar pendek footer ikut turun, tidak menimpa Launcher.
- Indikator kerja di atas footer ("Membuka proyek…", progres impor) juga rata tengah.
- Blok Launcher selebar maksimal 1000px dengan margin samping minimal 16px. Bingkai kanan selalu selebar setengah blok dikurangi jarak (sama di tiga app), bukan lebar tetap yang berbeda per app.
- Prop `fullscreen` (tinggi `100dvh`, bisa diubah lewat `--screen-h`) dan `footer` menyediakan posisi ini; app tidak menyusun tengahnya sendiri.
- Warna sama: latar halaman `bg` (#1c1c1c gelap, sama di tiga app, bukan kanvas yang lebih gelap), bingkai `surface-1`, ubin `surface-3` netral (bukan berwarna aksen), tombol utama `flat` `accent`. Satu-satunya warna aksen di layar: tombol utama dan potongan logo.

## Bilah atas (sama di tiga app, mengikuti RONA)
- Di kanan atas layar Launcher hanya ada dua tombol ikon: **Bantuan** (ikon `help`, membuka menu Pintasan keyboard dan Tentang, lihat README TopBar) lalu **Pengaturan** (ikon `gear`, membuka SettingsDialog). Button `text`, `small` (32 px), jarak 4 px, 8 px dari atas dan 12 px dari kanan.
- Tidak ada nama project atau tombol lain di Launcher.
- Di komponen: `fullscreen` dengan `onHelp` dan `onSettings`.

## Ukuran pasti (desktop | HP)
| Bagian | Nilai |
|---|---|
| Logo (`SuiteMark` varian logo) | tinggi 40 px; jarak ke judul 16 px |
| Judul | 28 px, tinggi baris 32 px, berat 600, `fg` \| 24 px, tinggi baris 30 px |
| Kalimat tujuan | 14 px, tinggi baris 20 px, `fg-muted`, maksimal 44 karakter per baris; jarak ke judul 12 px |
| Blok | maks 1000 px, dua kolom setara, jarak kolom 48 px, jarak baris 32 px \| satu kolom, jarak 24 px |
| Bingkai | lebar (1000 − 48) / 2 = 476 px, tinggi minimal 320 px, sudut 28 px, padding 32 px atas-bawah dan 24 px samping, latar `surface-1`, garis 1 px putus-putus `border-strong` (garis penuh `border` bila tidak bisa seret) \| setinggi isi, padding atas cukup agar potongan tidak menyentuh tombol |
| Ubin folder | 64 px, sudut 20 px, `surface-3`, ikon 28 px \| tidak ada |
| Tombol di bingkai | `large` (48 px, teks 16 px, sudut 8 px), jarak antartombol 12 px \| selebar bingkai, bertumpuk |
| Petunjuk seret | 13 px, tinggi baris 18 px, `fg-muted`, maksimal 32 karakter per baris \| tidak ada |
| Kartu daftar terakhir | sudut 12 px, `surface-1`, garis `border`; judul 13 px `fg-muted`; baris minimal 56 px, nama 14 px, keterangan 12 px |
| Footer | teks 12 px `fg-muted`, satu baris rata tengah, 16 px dari dasar |

## Tata letak dua kolom (desktop)
- Kolom kiri **rata atas dengan bingkai**: tepi atas logo sejajar tepi atas bingkai. Kolom kiri tidak dipusatkan terhadap bingkai.
- Kartu "Terakhir dibuka" menempel **32 px di bawah kalimat tujuan** dan **setinggi isinya** (judul + baris). Kartu tidak diregangkan dan tidak didorong ke dasar bingkai.
- Bingkai setinggi kolom kiri, minimal 320 px. Dengan satu baris recent, bingkai tetap 320 px dan dasar kartu berada di atas dasar bingkai.
- Tanpa project terakhir: kolom kiri di tengah tinggi bingkai (satu-satunya kasus dipusatkan).

## Susunan
- Komponen mengikuti lebar wadahnya (container query 800px), bukan lebar layar, jadi sama benar di Storybook, jendela sempit, dan HP.
- **Desktop (wadah di atas 800px):** dua kolom setara dengan jarak 48px, tepi kiri dan kanan rata dengan konten app. Kolom kiri: logo `SuiteMark` varian `logo` 40px, judul "Buka folder untuk mulai", kalimat tujuan app (maksimal 44 karakter per baris), lalu kartu "Terakhir dibuka". Kolom kanan: bingkai "Buka folder" setinggi kolom kiri (minimal 320px). Tanpa project terakhir, kolom kiri berada di tengah tinggi bingkai.
- **HP (wadah 800px ke bawah):** satu kolom, urutan: logo dan judul, bingkai, daftar terakhir. Ubin folder besar di bingkai dihapus di HP (tombol sudah berikon folder); bingkai setinggi isinya, tombol selebar bingkai, judul 24px. Layar sentuh tidak bisa seret-lepas: prop `canDrop` dimatikan, bingkai menjadi garis penuh (bukan putus-putus, karena bukan lagi area lepas) dan petunjuk seret tidak ditampilkan. Bingkai tetap sebagai wadah aksi. Potongan logo menonjol 8px ke kanan: sisakan margin samping app minimal 16px. Aksi utama selalu terlihat tanpa menggulir di layar 360x640.
- Jarak antarblok 24px di HP dan 32px di desktop; isi bingkai ditengah dengan jarak 16px.

## Bingkai "Buka folder"
- NATA: tombol **Buka folder** tanpa ikon (hanya teks); ubin folder 64 px di desktop tetap ada. Di HP NATA tanpa ubin dan tanpa ikon.
- Aksi: **Buka folder** (utama) dan **Proyek baru** (`outlined`, ikon plus), berdampingan di desktop dan bertumpuk selebar bingkai di HP. Tombol `canOpenFolder` dan `canCreate` mengatur mana yang tampil: RONA dan KALA menampilkan keduanya (project bisa disimpan di penyimpanan browser), NATA hanya Buka folder karena menyortir folder yang sudah ada. Tanpa pemilih folder (browser tanpa `showDirectoryPicker`; Chrome Android 158 punya, lihat Fondasi/Katalog), "Proyek baru" menjadi aksi utama (`flat`, `accent`), judul berganti "Buat proyek untuk mulai", ubin folder dan petunjuk seret dihapus.
- Bingkai bergaris putus-putus `border-strong` (garis penuh `border` bila `canDrop` mati), sudut 28px (sudut bingkai logo), latar `surface-1`. Isinya, dari atas: ubin folder (64px, hanya desktop dan hanya bila "Buka folder" tersedia; versi proyek baru tanpa ubin), baris tombol aksi (`large`), petunjuk 13px. Isi bingkai di tengah tegak dan mendatar dengan jarak 16px; tidak ada ruang kosong yang dicadangkan di antara tombol dan petunjuk (kolom nama "Proyek baru" baru menempati baris sendiri saat dibuka; keputusan user 2026-12-14).
- Tombol adalah aksi yang bisa difokus di dalam bingkai; mengetuk area bingkai di luar tombol menjalankan aksi utamanya. Bingkai itu sendiri bukan tombol (menghindari tombol di dalam tombol).
- Sudut kanan atas memakai potongan logo app, seperti logonya: RONA lingkaran, NATA kotak, KALA batang. Potongan diberi cincin warna latar sehingga tampak masuk memotong garis bingkai. Ini satu-satunya dekorasi di layar.
- Saat folder diseret di atasnya: latar `accent-soft`, garis menjadi penuh `accent-strong`, petunjuk berganti "Lepaskan untuk membuka folder."
- Hover (pointer halus): latar `surface-2` dan garis sedikit lebih terang. Tanpa glow radial atau gradient.

## Kartu "Terakhir dibuka"
- Kartu `surface-1` bergaris tipis, sudut 12px. Judul 13px di dalam kartu. Tiap project satu baris penuh yang bisa ditekan (tinggi minimal 56px): ubin folder 32px, nama (14px, tebal sedang, terpotong dengan elipsis), keterangan 12px di bawahnya (tanpa kata "Dibuka": "2 jam lalu, 1.284 file", agar tidak terpotong di HP), di kanan tombol menu ⋮ (Button `text` `small`, ikon `more`) berisi "Hapus dari daftar" (NATA, keputusan user 2026-12-14: **Ganti nama proyek** (ikon pensil, dialog satu kolom isian) di atasnya; nama itu nama tampilan di daftar terbaru dan TopBar, folder di disk tidak diganti namanya dan nama tetap dipakai saat project dibuka lagi; RONA: **Ganti nama proyek** (ikon pensil, dialog satu kolom isian seperti Ganti nama di menu project; nama ditulis ke database project dan daftar terbaru, akses folder diminta bila perlu) lalu **Hapus proyek** (danger, terakhir), keputusan user 2026-12-14); tanpa panah. Mengetuk baris membuka project. Tidak ada tombol "Buka" terpisah.
- Hover: latar baris `surface-2`. Fokus keyboard: cincin dua lapis di dalam baris.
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

## Splash sebelum app siap
- Latar `bg` penuh, `SuiteMark` varian tanda 48 px di tengah layar, lalu 20 px di bawahnya garis progres linear indeterminate: lintasan 132 x 2 px (abu 25%, sudut 2 px), segmen 40% warna `accent-strong` app yang menyapu dari kiri ke kanan 1,15 s berulang (sama dengan RONA). Tanpa teks, tanpa spinner. Kurangi animasi: segmen diam selebar lintasan. Hilang dengan fade 200 ms begitu Launcher atau layar kerja siap. Kurangi animasi: langsung hilang. Tidak tampil lebih dari yang diperlukan (tanpa durasi minimum).

## URL project dan Lanjutkan project (refresh)
- Project yang terbuka punya URL sendiri berisi id-nya (RONA `/p/:projectId/…`, NATA `/project/:projectId`; `/project` tanpa id diarahkan ke `/`, id = id di daftar "Terakhir dibuka", tetap untuk folder yang sama). Membuka project dari Launcher menambah satu entri riwayat; Back meminta konfirmasi lalu menutup project, Forward membukanya lagi. Menutup project kembali ke `/` (mengganti entri, tanpa konfirmasi).
- Refresh atau membuka URL itu langsung membuka ulang project yang sama tanpa kembali ke Launcher. Selama membuka tampil Splash (bukan Launcher). Id tidak dikenal atau project gagal dibuka: kembali ke `/` (Launcher menampilkan alasannya).
- Folder yang izinnya sudah habis tidak bisa dibuka tanpa klik (`requestPermission()` butuh gestur), jadi tampil layar **Lanjutkan project** di URL yang sama: bilah atas Launcher (Bantuan, Pengaturan), di tengah layar `SuiteMark` 48 px, nama project 18 px tebal 600, satu kalimat 14 px `fg-muted` (maks 384 px) bahwa browser perlu izin lagi, lalu bertumpuk di tengah: Button `flat` `accent` ikon folder "Izinkan akses dan lanjutkan" dan Button `text` `small` "Kembali ke daftar proyek". Jarak antarblok 24 px, antartombol 8 px.

## Buka folder di HP
- "Buka folder" tampil bila `"showDirectoryPicker" in window`, juga di HP (Chrome Android membuka pemilih folder sistem). Jangan sembunyikan menurut `pointer: coarse` atau lebar layar; yang dimatikan di layar sentuh hanya seret-lepas (`canDrop`).
