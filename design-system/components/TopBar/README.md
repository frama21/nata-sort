# TopBar

Bilah atas yang sama di tiga app: logo, nama project dan path, bantuan, pengaturan.

## Aturan
- Tinggi `topbar` 48px, `surface-1`, garis bawah `border`. Tanpa gradient atau blur.
- Urutan tetap, kiri ke kanan: logo 24 px, nama project (500) dengan path redup 12 px (path hanya bila diketahui; di browser tanpa path tampil nama saja), [alat tengah], lalu di kanan: [indikator aktivitas, HP saja], **Tutup project** (Button `text` `small`, ikon `x`, hanya saat project terbuka; di bawah 720 px ikon saja dengan aria-label dan tooltip), Bantuan, Pengaturan.
- **Alat tengah** (`center`): satu kelompok alat khusus app, di tengah ruang antara nama project dan grup kanan (tidak pernah menimpa keduanya), mis. SegmentedControl tampilan "Satu | Grid" (NATA) atau "Library | Develop" (RONA). Bukan tombol aksi. Di HP disembunyikan. Bila alat tengah memilih layar bertingkat (RONA Library | Develop), di HP layar anak (Develop) menampilkan tombol kembali (Button `text` `small` ikon `prev`, aria-label "Kembali ke Library") di kiri logo; layar induk tidak. Alat tengah lain (NATA Satu | Grid) pindah ke ActionBar.
- Grup kanan, urutan tetap: [indikator aktivitas, HP saja], [Urungkan, Ulangi: layar edit saja], [Tutup project], Bantuan, Pengaturan, [aksi utama layar].
- **Aksi utama layar** (`primary`): maksimal satu, di ujung kanan, Button `flat` `accent` `small` berikon (mis. RONA dan KALA "Ekspor"). Satu-satunya tombol berwarna di TopBar. Di bawah 480 px aksi utama menjadi ikon saja (aria-label + tooltip).
- Tidak ada tombol pindah app (NATA, RONA, KALA) di TopBar; keputusan user 2026-11-28.
- Tidak ada tombol lain di TopBar. Status simpan tidak di TopBar desktop (StatusBar). Alat tampilan kanvas (sebelum/sesudah, zoom, pas layar) ada di bilah alat kanvas, bukan TopBar. Nama project tidak berupa menu tarik.

## Tombol Bantuan dan Pengaturan (sama di Launcher dan layar kerja)
- **Bantuan** (ikon `help`, label "Pintasan dan bantuan") membuka Menu dengan tiga item, urut: **Pintasan keyboard** (Kbd `?`, membuka panduan ShortcutHelp berkelompok), **Alur kerja suite** (membuka dialog "Alur kerja suite", lihat README utama) dan **Tentang <App>** (membuka Pengaturan di tab Tentang). Tidak ada item lain, kecuali NATA di bawah 1080 px saat project terbuka: **Tampilkan detail** / **Sembunyikan detail** (ikon panel kanan) sebagai item pertama, karena di lebar itu NATA tidak punya panel kanan tetap atau tombol detail di kanvas. Di HP membuka sheet detail foto, di 720 sampai 1079 px membuka panel kanan melayang.
- **RONA (keputusan user 2026-12-14):** di tata letak HP (Launcher, Library, Develop) tanpa tombol Bantuan; isinya tetap terjangkau: Tentang dan Salin info diagnostik di Pengaturan > Tentang, pintasan keyboard memang hanya di desktop. Menu Bantuan RONA di desktop tanpa item Alur kerja suite (pindah ke Pengaturan > Tentang). **NATA (keputusan user 2026-12-14):** menu Bantuan tanpa item Alur kerja suite dan Tentang NATA (keduanya di Pengaturan > Tentang / tombol Pengaturan); isinya Pintasan keyboard, didahului Tampilkan/Sembunyikan detail di bawah 1080 px saat project terbuka.
- **Pengaturan** (ikon `gear`) membuka SettingsDialog di tab terakhir yang dibuka, bawaan Tentang.
- Indikator aktivitas tidak di TopBar desktop (lihat StatusBar); di HP ada di kanan sebelum kedua tombol ini.

## Fitur RONA yang dipertahankan
- Nama project bisa berupa tombol menu (chevron 16 px) berisi Import photos, Write sidecars, Close project; Close project juga tetap tombol sendiri.
- Kelompok kanan boleh memuat Undo/Redo, Sebelum/sesudah (ikon), toggle sidebar katalog, dan Import photos (Button `text` ikon) di depan Close project. Di HP: Undo/Redo/Info dan ikon Import/Export tetap di TopBar; nama project memotong dengan elipsis dan tidak pernah tertimpa ikon (ikon mendapat lebar tetap, nama mengisi sisa).
- RONA Develop di HP (keputusan user 2026-12-13): logo dan nama project disembunyikan, kiri hanya tombol kembali ke Library; menu project dibuka dari Library. Semua ikon tetap 44 px dan tidak pernah bertumpuk. RONA di HP (Library dan Develop, keputusan user 2026-12-13): tanpa tombol Tutup project sendiri, karena menu project (nama + chevron di Library) sudah memuat Close project; dari Develop lewat tombol kembali lalu menu project. Di desktop tombol tetap ada. Indikator simpan di HP berupa ikon saja dengan lebar tetap, tidak menggeser ikon lain.
