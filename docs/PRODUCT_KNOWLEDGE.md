# NATA — Product Knowledge

> Dokumen acuan tunggal tentang produk **NATA** (paket `nata-sort`): apa itu, untuk siapa, bagaimana cara kerjanya, apa yang sudah dan belum ada, serta bagaimana dibangun, diamankan, dan dijalankan.

|                    |                                                                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| **Versi produk**   | 2.12.0 (rilis 2026-12-24); perubahan sesudahnya dicatat di bagian `[Unreleased]` `CHANGELOG.md` (bagian itu hanya ada selama ada perubahan yang belum dirilis) (lihat [Bagian 19](#19-riwayat-versi)) |
| **Snapshot kode**  | Branch `develop`, 2026-12-24, HEAD `e11ca51`, `package.json` 2.12.0                                                            |
| **Sumber utama**   | Kode di `src/` (`core/`, `app/`, `features/`, `shared/`), `package.json`, `bunfig.toml`, `vite.config.ts`, `Dockerfile`, `docker-compose.yml`, `firebase.json`, `mcp/`, `scripts/`, `sonarqube/` |
| **Sumber sekunder**| [`../README.md`](../README.md), [`../CHANGELOG.md`](../CHANGELOG.md), dan dokumen di folder ini (`PRD.md`, `SPEC.md`, dst.; sebagian masih berlabel v2.0.1 dan usang, lihat [Bagian 21](#21-ketidakkonsistenan-dokumen-vs-kode)) |
| **Pembaca**        | Tim produk, engineer baru, QA, support, dan stakeholder non-teknis                                                               |
| **Aturan konflik** | Bila dokumen lama dan kode berbeda, **kode yang benar**. Klaim yang hanya berasal dari docs lama ditandai _(per docs v2.0.1)_.   |

## Daftar Isi

1. [Ringkasan eksekutif](#1-ringkasan-eksekutif)
2. [Visi, misi, dan positioning](#2-visi-misi-dan-positioning)
3. [Problem statement dan gap pasar](#3-problem-statement-dan-gap-pasar)
4. [Target pengguna dan persona](#4-target-pengguna-dan-persona)
5. [Goals, non-goals, dan prinsip produk](#5-goals-non-goals-dan-prinsip-produk)
6. [Peta fitur](#6-peta-fitur)
7. [User flows](#7-user-flows)
8. [Keyboard dan interaksi](#8-keyboard-dan-interaksi)
9. [Format yang didukung](#9-format-yang-didukung)
10. [Aturan bisnis dan batas (constants)](#10-aturan-bisnis-dan-batas-constants)
11. [Arsitektur ringkas](#11-arsitektur-ringkas)
12. [Keamanan dan privasi](#12-keamanan-dan-privasi)
13. [Deployment dan operasi](#13-deployment-dan-operasi)
14. [Desain dan UX](#14-desain-dan-ux)
15. [Kualitas dan pengujian](#15-kualitas-dan-pengujian)
16. [Tech stack dan dependensi](#16-tech-stack-dan-dependensi)
17. [Metrik keberhasilan](#17-metrik-keberhasilan)
18. [Roadmap dan backlog](#18-roadmap-dan-backlog)
19. [Riwayat versi](#19-riwayat-versi)
20. [Risiko, keterbatasan, dan known issues](#20-risiko-keterbatasan-dan-known-issues)
21. [Ketidakkonsistenan dokumen vs kode](#21-ketidakkonsistenan-dokumen-vs-kode)
22. [FAQ dan pertanyaan terbuka](#22-faq-dan-pertanyaan-terbuka)
23. [Glosarium dan peta sumber](#23-glosarium-dan-peta-sumber)

---

## 1. Ringkasan eksekutif

**NATA** adalah aplikasi web untuk **menyortir foto dan video lokal dengan keyboard**, yang berjalan **100% di browser**. Pengguna membuka sebuah folder di komputernya, melihat file satu per satu berurutan menurut waktu pengambilan, lalu menekan tombol angka `1`–`9` untuk memasukkan file ke sub-folder tujuan. **Tidak ada satu byte pun yang diunggah.** Tidak ada akun, telemetri, atau backend untuk media pengguna.

| Atribut             | Nilai                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------- |
| Nama brand          | **NATA**                                                                                                      |
| Judul aplikasi/PWA  | "NATA — Local Photo & Video Sorter"                                                                            |
| Nama paket          | `nata-sort` (juga nama image/container Docker)                                                                |
| Nama folder/remote  | `nata-sort` (lokal) dan `frama21/nata-sort` (GitHub, dipakai juga di `security.txt`)             |
| Bahasa antarmuka    | **Inggris dan Indonesia** (i18next, `locales/en.json` dan `locales/id.json` di tiap folder yang memakainya); default Inggris, pilihan disimpan; `<html lang>` mengikuti bahasa |
| Bahasa kode/dokumen | Inggris (kode, komentar, README, CHANGELOG)                                                                   |
| Browser             | **Chromium saja**: Chrome, Edge, Opera (butuh File System Access API dan secure context)                      |
| Platform            | Web/PWA (dapat dipasang, bisa offline). Desktop target utama; mobile didukung bila browser punya API tersebut |
| Model data          | Satu file JSON `.nata-sort-db.json` **di dalam folder yang dibuka**, ditambah katalog bersama suite `.creative-suite.json` (rating, label warna, flag, koleksi folder; dipakai juga RONA dan KALA) |
| Server              | Hanya menyajikan file statis (nginx tanpa-hak-istimewa, konfigurasi ada di `Dockerfile`). Tidak memproses media.                                     |

**Nilai inti dalam satu kalimat:** _sortir ribuan file secepat Anda bisa menekan tombol angka, tanpa menyerahkan foto ke layanan cloud._

**Hal yang membuat NATA berbeda:**

- Privasi absolut — tanpa upload, tanpa telemetri, CSP mengunci egress.
- Satu ketukan per file, otomatis maju ke file berikutnya.
- Urutan kronologis dari metadata (EXIF / header video), bukan nama file.
- Preview RAW dari banyak vendor kamera langsung di browser (JPEG tertanam + fallback LibRaw), serta HEIC, TIFF, JPEG 2000, dan JPEG XL (bila browser tidak bisa) yang didekode di perangkat. Video yang tidak bisa diputar browser diputar oleh pemutar NATA sendiri. Mesin bangunan sendiri (`scripts/engines/`) hanya berisi dekoder format bebas; codec berpaten didekode perangkat.
- Aman untuk data: default Copy, tidak pernah menimpa file, undo, progres tersimpan otomatis.

---

## 2. Visi, misi, dan positioning

**Visi** _(PRD)_: Memberi siapa pun yang punya pustaka media lokal besar cara yang cepat, privat, dan menyenangkan untuk memilah ribuan file — secepat menekan tombol angka — tanpa menyerahkan foto ke layanan cloud.

**Enam pilar produk**

| #   | Pilar                         | Arti praktis                                                                          |
| --- | ----------------------------- | ------------------------------------------------------------------------------------- |
| 1   | Local-first dan privat        | File dibaca/ditulis langsung di disk pengguna lewat File System Access API            |
| 2   | Cepat dengan keyboard         | `1`–`9` memilah dan maju otomatis; navigasi `←` `→` `Space`; `U` ke file belum disortir |
| 3   | Fasih berbagai format         | Raster, SVG, ICO, HEIC, TIFF, JPEG 2000, RAW, dan video                              |
| 4   | Tangguh dan dapat dipulihkan  | Undo, nama file anti-tabrakan, DB auto-save, reset aman bila DB rusak                 |
| 5   | Dapat dipasang dan offline    | PWA; mesin dekode WASM ikut di-precache                                               |
| 6   | Dikeraskan secara default     | CSP ketat, cross-origin isolation, container read-only, audit dependensi              |

**Positioning:** alat triase **ringan** antara _file manager_ OS (privat tapi lambat dan tanpa urutan kronologis/preview RAW) dan _DAM/katalog_ desktop (kuat tapi berat, berbayar, dan memaksa import). NATA bukan editor, bukan katalog, dan bukan layanan cloud.

---

## 3. Problem statement dan gap pasar

**Siapa yang punya masalah:** fotografer, videografer, kreator, dan orang tua dengan tumpukan hasil SD-card, folder "to-sort", dan impor dari ponsel.

**Mengapa solusi yang ada kurang:**

| Alternatif            | Kekurangan                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------- |
| Layanan cloud         | Perlu upload (bandwidth, kuota), isu privasi dan residensi data                             |
| DAM/katalog desktop   | Lambat, berpendirian soal katalog/import, sering berbayar, berlebihan untuk tugas sederhana |
| File manager OS       | Privat, tetapi tanpa urutan kronologis, preview RAW/video lemah, tanpa pemilahan satu tombol, tanpa undo yang sesuai |

**Celah yang diisi NATA** — alat yang sekaligus: (1) bekerja pada file di tempat, (2) mengurutkan menurut waktu ambil sebenarnya, (3) mem-preview format terluas, (4) memilah dengan satu tombol + Copy/Cut + undo, (5) tanpa upload/akun/instalasi/konfigurasi, (6) berfungsi offline.

**Bila tidak diselesaikan:** pustaka tetap tak tersortir, pengguna membayar dan mempelajari software berat, atau mengorbankan privasi dengan mengunggah.

---

## 4. Target pengguna dan persona

| Persona                                    | Konteks                                                                                          | Bergantung pada                                                                 | Surface |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ------- |
| **A — "Rara"**, fotografer/kreator         | Pernikahan/acara; ribuan CR3/ARW + klip; tidak boleh mengunggah materi klien                     | Preview RAW tajam, urutan kronologis, mode Cut, undo. Contoh folder `Keep`/`Reject`/`Client-A` di tombol 1–3 | Desktop |
| **B — "Deni"**, individu sadar privasi     | Dump foto keluarga/pribadi; menolak cloud                                                        | Desain tanpa egress, mode Copy, PWA dengan jaringan dimatikan                   | Desktop |
| **C — "Mira"**, offline/konektivitas rendah| Sering bepergian; menyortir di laptop saat waktu luang                                           | Precache PWA (termasuk WASM RAW)                                                | Desktop |
| **D — "Anton"**, penyortir kasual di ponsel| Memilah screenshot dan klip di browser Chromium mobile                                           | Bar aksi bawah dengan satu tombol berwarna per folder, geser untuk navigasi     | Mobile  |

> Mobile bergantung pada ketersediaan File System Access API di browser mobile. Desktop adalah target utama.

---

## 5. Goals, non-goals, dan prinsip produk

### 5.1 Goals

| ID  | Goal                                                                                         |
| --- | -------------------------------------------------------------------------------------------- |
| G1  | Privasi absolut                                                                              |
| G2  | Triase cepat dengan keyboard                                                                 |
| G3  | Cakupan format luas (raster, SVG, RAW, video)                                                |
| G4  | Dapat dibalik dan aman untuk data (tak menimpa diam-diam, selalu bisa undo, state dipulihkan)|
| G5  | Tangguh (decoder macet, state rusak, format tak didukung)                                    |
| G6  | Akses tanpa gesekan (tanpa instalasi/akun/konfigurasi; PWA; offline)                         |
| G7  | Aman secara default                                                                          |

### 5.2 Non-goals

| ID  | Bukan tujuan                                                                  |
| --- | ----------------------------------------------------------------------------- |
| N1  | Sinkronisasi cloud, akun, atau berbagi                                        |
| N2  | Editing atau "develop" RAW                                                    |
| N3  | Indeks rekursif — hanya level atas folder yang dibuka                         |
| N4  | DAM penuh (tag, pencarian; rating, label, dan flag ringan lewat katalog bersama sudah ada sejak 2.8.0) |
| N5  | Paritas Firefox/Safari (API hanya ada di Chromium)                            |
| N6  | Pemrosesan media di sisi server                                               |
| N7  | Kolaborasi multi-pengguna                                                     |
| —   | Rename/rotate/crop/transcode; menghapus file sumber selain separuh "pindah" dari Cut atau penghapusan folder tujuan oleh pengguna; multi-folder/multi-tab; jaminan semua codec video; undo lintas reload; menjadi file manager umum |

### 5.3 Sepuluh prinsip produk _(`PRINCIPLES.md`)_

1. Privasi dan local-first
2. Zero-trust terhadap semua input
3. Aman secara default
4. Keselamatan data
5. Resilien dan degradasi anggun: gagal kecil, tidak pernah gagal diam-diam, tidak pernah gagal total
6. Performa dan responsif
7. Aksesibilitas dan inklusivitas, UI berbahasa Indonesia
8. Sederhana dan permukaan serangan kecil
9. Deployment reprodusibel dan dikeraskan
10. Maintainability dan konvensi

**Urutan prioritas keputusan (yang lebih atas menang):** Privasi → Keselamatan data → Keamanan/zero-trust → Resiliensi → Kesederhanaan → Performa, aksesibilitas, DX.

**Uji untuk setiap usulan:** _Apakah ini menjaga byte tetap di perangkat, menjaga file pengguna aman, menjaga default tetap aman, dan membatasi dampak kegagalan pada satu file?_

**Enam prinsip kode (kriteria review):** Clean Code, YAGNI, DRY, KISS, Semantic (HTML/penamaan), A11y.

### 5.4 Aturan proyek yang berlaku saat berkontribusi

- Tidak ada upload, telemetri, atau egress jaringan baru; jangan melemahkan CSP atau menambah `connect-src` untuk konten pengguna.
- Jangan menimpa file pengguna (pakai `getUniqueFileName`); default Copy; aksi destruktif harus bisa di-undo.
- Penulisan DB hanya lewat store project-db (`src/core/db/stores/project-db.store.ts`, yang mengantre semua tulis lewat `enqueue`/`writeChain` di `src/core/db/stores/db-session.store.ts`); DB dan log operasi tidak boleh memuat handle atau objek `File`.
- Input dianggap bermusuhan: validasi dan batasi file, field DB, nama folder. Tanpa `dangerouslySetInnerHTML` untuk data tak tepercaya; SVG hanya via `<img>`.
- Layout satu arah: `app → features → shared`, dengan mesin tanpa UI di `src/core` (impor dari luar hanya lewat pintu `@/core/<mesin>`: `ports`, `project`, `catalog`, `collections`, `db`, `files`, `folders`, `recent`, `media`, `session`); impor lewat `index.ts` tiap slice (ditegakkan `bun run check:architecture` dan oxlint). Struktur folder (satu folder per jenis isi: `constants/`, `types/`, `helpers/`, `services/`, `stores/`; satu berkas bersufiks per topik; barrel di tiap folder; berkas ≤ 300 baris; halaman ≤ 120 baris dan hanya merangkai) di `src/core` dan `src/features/*` ditegakkan `bun run check:structure` dan aturan oxlint `nata/structure`. Pembaruan katalog bersama hanya lewat `src/core/catalog/services/catalog.service.ts`.
- Format baru hanya ditambahkan di registri `src/core/media/constants/` (pencarian dan `isPreviewable` ada di `src/core/media/helpers/file-formats.helpers.ts`).
- Cabut blob URL, hentikan worker WASM; async yang tampil ke pengguna dibungkus try/catch/finally dan menampilkan toast.
- Dependensi produksi seminimal mungkin; `bun audit` harus bersih.
- Jangan ubah tanpa alasan kuat: CSP/header di konfigurasi nginx dalam `Dockerfile` dan `firebase.json`, timeout 20 detik libraw, versi skema DB `"2.0"`.

---

## 6. Peta fitur

### 6.1 Ringkasan status

| #   | Fitur                                              | Status       | Catatan                                                              |
| --- | -------------------------------------------------- | ------------ | -------------------------------------------------------------------- |
| F1  | Buka folder lokal & scan level atas                | Shipped      | Tidak rekursif                                                       |
| F2  | Urutan kronologis                                  | Shipped      | EXIF/header video → fallback `lastModified`                             |
| F3  | Preview raster, SVG, ICO                           | Shipped      | Via `<img>` blob URL                                                 |
| F4  | Preview RAW                                        | Shipped      | JPEG tertanam lebih dulu (didekode di worker, orientasi EXIF diterapkan); dekode LibRaw hanya bila preview kecil bertahan sebentar atau foto di-zoom |
| F5  | Preview video                                      | Shipped      | Pemutar native bila browser bisa, selain itu pemutar NATA; codec berpaten didekode perangkat; tanpa konversi |
| F6  | HEIC/HEIF, TIFF, JPEG 2000, JPEG XL                | Shipped      | Didekode di worker pada perangkat; ada batas ukuran (lihat 6.4)      |
| F7  | Panel metadata                                     | Shipped      | Foto dan video; lazy dan ter-cache                                   |
| F8  | Sortir `1`–`9` + auto-advance                      | Shipped      |                                                                      |
| F9  | Mode Copy / Cut                                    | Shipped      | Default Copy                                                         |
| F10 | Nama file anti-tabrakan                            | Shipped      | `_1`, `_2`, …                                                        |
| F11 | Undo (maks 20)                                     | Shipped      | Hanya sesi berjalan                                                  |
| F12 | Lompat ke belum disortir (`U`)                     | Shipped      | Dengan wraparound dan state "semua tersortir"                        |
| F13 | Kelola folder tujuan + validasi nama               | Shipped      | Hapus folder meminta konfirmasi; hanya file NATA yang dibersihkan, folder berisi file lain tetap ada (lihat [Bagian 20](#20-risiko-keterbatasan-dan-known-issues)) |
| F14 | Multi-select dan batch sort                        | Shipped      | 1 batch = 1 entri undo                                               |
| F15 | Filmstrip dan grid (virtual scroll)                | Shipped      | v2.1.0 / v2.2.0; sejak 2.8.0 divirtualisasi (`@tanstack/react-virtual`) |
| F16 | Zoom, pan, loupe                                   | Shipped      | Loupe hanya desktop                                                  |
| F17 | Log operasi dan statistik                          | Shipped      | Tampil 3 terakhir; simpan 50                                         |
| F18 | Persistensi DB dan resume                          | Shipped      | `.nata-sort-db.json`                                                  |
| F19 | PWA / offline                                      | Shipped      | App shell + WASM di-precache; update menunggu tombol Muat ulang; pasang dari Pengaturan |
| F20 | Tema terang/gelap ("Calm Light", aksen teal)       | Shipped      | Toggle 2 arah; default gelap (lihat 6.14 dan Bagian 14)              |
| F21 | Dialog Pengaturan (tombol Pengaturan atau `Ctrl/Cmd+,`): Tentang, Tampilan, Pintasan dan MCP (keduanya hanya layar >= 720 px dengan pointer halus), Changelog | Shipped | Menggantikan halaman `/help` (dihapus); tema, aksen, bahasa, kurangi animasi, legenda pintasan ada di tab Tampilan; di ponsel dialog jadi sheet |
| F22 | Panduan pintasan keyboard (`?`) dan legenda di bawah kanvas | Shipped | Tab "Pintasan" pada dialog Pengaturan; legenda 3 baris (sortir, panah, undo) bisa disembunyikan |
| F24 | Menu proyek (top bar: Ganti nama, Ganti proyek, Tutup proyek) + Proyek terbaru (welcome) | Shipped | Daftar di IndexedDB, virtual scroll > 5 baris, menu ⋮ ganti nama / hapus dari daftar, versi app |
| F23 | Mobile (bar aksi bawah, sheet panel, swipe, pinch) | Shipped      | Di bawah 720 px panel folder/info jadi sheet (720–1079 px detail melayang) |
| F24 | Redo                                               | **Not built**| Backlog (FR-C1)                                                      |
| F25 | Rename / template nama                             | **Not built**| Nama asli dipertahankan                                              |
| F26 | Scan rekursif                                      | **Not built**| Non-goal N3 / Could                                                  |
| F27 | Ekspor laporan sortir                              | **Not built**| Backlog (FR-C7)                                                      |
| F28 | Pengalih bahasa EN/ID                              | Shipped      | tab Tampilan di dialog Pengaturan; default Inggris                         |
| F30 | Notifikasi toast + indikator aktivitas + status bar | Shipped      | Aktivitas file di status bar (≥ 720 px) atau top bar (ponsel); toast kanan-bawah (desktop) atau tengah-bawah (ponsel) untuk sisanya; status bar 24 px berisi hitungan |
| F29 | Pintasan untuk folder ke-10 dan seterusnya         | Partial      | Hanya 9 folder pertama mendapat angka otomatis; pintasan tiap folder bisa diganti ke tombol lain yang tidak dicadangkan |
| F31 | Katalog bersama: rating, label warna, flag pick/reject, menu Filter (`FilterPopover`) | Shipped | 2.8.0; `.creative-suite.json` (+ `.bak`), koleksi folder, banner kerusakan katalog dan perubahan eksternal |
| F32 | Server MCP + jembatan WebSocket ke tab           | Shipped      | 2.8.0; `mcp/`, Pengaturan > MCP, aktif manual, hanya desktop; 10 alat, log audit `.nata-sort-mcp-log.jsonl` |
| F33 | Filter tampilan: rating minimum, flag, label, Belum disortir, folder | Shipped | Tombol Filter di top bar (semua ukuran layar, single dan grid); filter diingat per proyek di perangkat ini (tidak masuk katalog) |
| F34 | Jendela persiapan foto di sekitar foto saat ini  | Shipped      | Look-ahead mengikuti arah langkah; membatasi decode, metadata, dan RAW; melepas blob URL di luar jendela (lihat 6.4) |

### 6.2 Buka folder dan scan (F1)

- Satu tombol **"Buka folder"** memanggil `window.showDirectoryPicker()`.
- Scan memakai `dirHandle.values()`, **hanya level atas**. Yang masuk daftar: entri bertipe file dengan ekstensi terdaftar. Sub-folder dan file DB dilewati; file yang tidak terbaca (terkunci atau hilang saat scan) dilewati dengan toast "N berkas tidak dapat dibaca dan dilewati", tanpa membatalkan pembukaan. Folder juga bisa diseret ke layar sambutan (yang dilepas harus folder; selain itu toast "Seret sebuah folder, bukan file."). Setelah folder terbuka, URL pindah ke `/project/<id>` (entri riwayat baru); Back kembali ke `/` dan menutup proyek. Membuka URL `/project/<id>` langsung (refresh, bookmark) memuat ulang proyek itu: izin yang masih berlaku membukanya langsung, jika tidak tampil layar "Izinkan akses dan lanjutkan" (browser meminta izin lagi hanya dari klik); id yang tak dikenal atau proyek yang gagal dibuka mengembalikan ke `/`.
- Folder tanpa file yang didukung: banner error "Tidak ada foto yang didukung di "X". Pilih folder yang berisi foto atau video." dan tetap di layar awal (tidak masuk daftar proyek terbaru).
- Browser tanpa API: toast "Browser tidak mendukung File System Access API" dan pesan untuk memakai Chrome/Edge/Opera terbaru.
- Membatalkan picker (`AbortError`) tidak dianggap error; kembali diam ke state awal.
- Membuka folder baru: blob URL dicabut; antrean RAW, set gagal-decode, antrean metadata, tumpukan undo, seleksi, error, dan operasi direset.
- **Penjaga keluar halaman:** bila ada foto termuat dan pengguna berpindah rute, dialog in-app ("Tinggalkan halaman ini?", tombol Tetap di sini / Tinggalkan; sebelumnya `window.confirm`) memberi tahu bahwa folder akan ditutup (progres sudah tersimpan). Handle folder hanya ada di memori. Menutup atau memuat ulang tab saat ada penulisan berjalan (sortir atau simpan tertunda) memicu peringatan bawaan browser (`beforeunload`); tanpa penulisan berjalan tidak ada peringatan.
- Tidak ada batas ukuran file atau jumlah item saat scan. Grid dipaginasi hanya demi performa.

### 6.3 Urutan kronologis (F2)

- Terlama lebih dulu. Prioritas kunci urut:
  - **Gambar:** EXIF `DateTimeOriginal` → `DateTimeDigitized` → `DateTime`.
  - **Video:** tag kontainer (`com.apple.quicktime.creationdate` → `creation_time` → `modification_date` → `date`).
  - **Lainnya / gagal:** `File.lastModified`.
- Seri sama diurut `name.localeCompare`.
- Tanggal diekstrak oleh **8 worker** paralel, hanya untuk file yang belum punya cache metadata; membuka ulang folder yang sudah ter-cache nyaris instan. Progres toast: "Membaca tanggal foto n/total…" (diperbarui tiap 8 file).
- Format tanggal yang diterima: `"2023:01:02 13:04:05"`, ISO 8601 dengan `T`, `"2023-01-02 13:04:05"`, dan `"UTC 2023-01-02 13:04:05"`. String tak terurai → `null` → pakai `lastModified`.

### 6.4 Preview (F3–F6)

| Jenis             | Perilaku                                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Raster/SVG/ICO    | `<img>` dari blob URL. Gagal decode → blob URL dibuat ulang dan dicoba hingga 2 kali, lalu spinner disembunyikan. SVG **hanya** lewat `<img>` sehingga skrip tak jalan. |
| Video             | `<video controls>` native dari blob URL bila browser bisa. Kontainer yang tidak dibuka browser (AVI, WMV, FLV, MPEG/VOB, TS/MTS/M2TS, MXF) langsung ke pemutar NATA; video lain pindah ke sana bila `<video>` gagal atau tanpa gambar. Mesin FFmpeg membuka kontainer, membaca info, dan mendekode format bebas (MPEG-1/2, MPEG-4, WMV 7/8, DV, ProRes, MP3, AC-3, dst.). Tidak ada dekoder NATA untuk H.264, HEVC, AAC, VC-1/WMV9, DNxHD, DTS, TrueHD, WMA Pro/Voice/Lossless, QCELP, CineForm, VP8, VP9, AV1, Opus: perangkat yang mendekode; bila tidak bisa, viewer menulis "This device does not support this format" beserta nama codec (hanya suara yang gagal: gambar tetap diputar dengan catatan). Interlaced di-deinterlace mesin, atau dicampur bila perangkat yang mendekode. Tanpa transcode. Thumbnail: satu frame (browser, batas 10 detik; selain itu mesin atau perangkat, 20 detik) dengan chip film. Tanpa zoom/loupe. |
| HEIC/HEIF, TIFF, JPEG 2000, JPEG XL | Didekode di paling banyak dua worker (HEIC, geotiff, hayro-jpeg2000, jxl-rs, dimuat saat dibutuhkan): 2048 px, 4096 px saat zoom, thumbnail 512 px; warna Display P3 iPhone dipertahankan; HEIC ditampilkan browser, atau NATA membaca berkasnya dan perangkat mendekode gambar HEVC-nya. TIFF termasuk 1-bit dan fax G3/G4, palet, abu-abu 2/4-bit, float, signed, CIELab/ICCLab, dan CMYK lewat profil warnanya (tanpa profil hanya perkiraan); JPEG 2000 termasuk CMYK, palet, alpha, dan signed. Tanpa preview bila file > 1 GB, > 200 megapiksel, dekode > 30 detik, file rusak, atau tata letak TIFF yang langka (lihat `ARCHITECTURE.md` 12.2). JPEG XL memakai mesin hanya bila browser tidak bisa. GoPro `.gpr` dan DNG berdata JPEG XL dikembangkan dulu ke DNG tak terkompresi (worker, 30 detik) sebelum LibRaw. |
| RAW               | Preview JPEG tertanam didekode untuk foto saat ini dan tetangga di jendela persiapan (lihat di bawah); dekode sensor `libraw` hanya sesuai syarat di bawah. Status: "Mendecode RAW…" / "Ini mungkin memerlukan waktu beberapa detik". Foto sebelumnya bertahan di layar sampai preview baru siap. |

**Pipeline RAW** (`src/app/platform/raw-decoder.ts` dengan `raw-embedded.ts`, `worker-pool.ts`, `raw-preview.worker.ts`; adaptor `DecoderPort`; mesin hanya memanggilnya lewat port, dan jadwalnya ada di `core/session/services/raw-preview.service.ts`, `raw-queue.service.ts`, `raw-thumbnails.service.ts`):

1. Pindai byte file untuk penanda JPEG `FF D8 FF` (SOI). Tiap kandidat membentang dari SOI ke SOI berikutnya di luar segmen headernya (atau EOF), maks 40 MB.
2. Baca ukuran frame dari header tiap kandidat (tanpa dekode), urutkan menurut lebar, lalu hanya yang **terlebar** didekode terskala dengan `createImageBitmap` (`resizeQuality: "low"`) dan di-encode ulang ke JPEG (kualitas 0,85) dengan sisi terpanjang ≤ 2048 px. Orientasi EXIF file RAW (atau EXIF milik JPEG itu sendiri) diterapkan, sehingga foto potret CR2/TIFF/DNG Apple tidak tampil miring; ukuran yang ditampilkan di panel info juga ikut tegak. Pekerjaan ini (baca file, dekode, encode) berjalan di **worker** (`raw-preview.worker.ts`, kolam di `worker-pool.ts`: 3 worker untuk preview, 2 untuk thumbnail) supaya thread utama tidak terblokir; tanpa worker atau `OffscreenCanvas` jalur yang sama berjalan di thread utama. File tanpa header terbaca memakai jalur lama: validasi hingga 6 kandidat terbesar dengan dekode penuh.
3. Hasilnya langsung dipakai, sekecil apa pun, dan ditandai **tajam** bila lebarnya asli ≥ 800 px. Preview tertanam kecil (tidak tajam) ditandai "lembut".
4. Gambar yang lebih besar (**hanya** untuk foto yang sedang ditampilkan: preview lembut yang bertahan 250 ms di layar, `FULL_RAW_DELAY_MS`, atau saat pengguna men-zoom melewati 1×, satu kali per foto): JPEG tertanam yang lebih lebar dari 2048 px dibaca ulang hingga 4096 px; selain itu dekode sensor LibRaw (`halfSize`, AHD `userQual: 3`, sRGB, 8-bit, white balance kamera, thumbnail LibRaw bila sensor gagal; **timeout 20 detik**; hanya bila file ≤ 80 MB). Bila gagal, preview tertanam tetap dipakai.
5. Hasil libraw serba putih (≥ 95% sampel byte = 255) dianggap gagal.
6. Pilihan terakhir: preview tertanam kecil, atau `null` ("Preview tidak tersedia").
7. Worker LibRaw dibuang (`dispose()`) setelah setiap dekode atau saat worker-nya gagal. LibRaw adalah bangunan NATA sendiri tanpa `eval`/`new Function`.
8. Dekode gagal dicatat dalam set gagal dan **tidak diulang** selama folder terbuka, kecuali pengguna menekan coba lagi.
9. Thumbnail filmstrip/grid untuk semua file yang membutuhkannya (RAW, HEIC, TIFF, JPEG 2000, video) dibuat di latar belakang dengan **3 antrean** (`RAW_THUMB_CONCURRENCY`), foto di layar dulu lalu yang terdekat dengan foto saat ini, 512 px, masing-masing sekali coba. RAW tanpa JPEG tertanam didekode lewat libraw, satu per satu (≤ 80 MB).
10. **Jendela persiapan:** foto di sekitar foto saat ini disiapkan searah langkah pengguna: `[saat ini, +1, -1, +2, +3]` bila maju, berbalik menjadi `[saat ini, -1, +1, -2, -3]` setelah dua langkah mundur berturut-turut (jeda ≤ 600 ms); mengikuti filter. Pemanasan gambar (2 decode sekaligus), pembaca metadata, dan pramuat RAW memakainya, yang paling mendesak dulu, dan melewati pekerjaan untuk foto yang sudah ditinggalkan. Foto ≥ 12 MP hanya melihat satu langkah ke depan. Blob URL di luar jendela (dan sel filmstrip di dekatnya, ±16) dilepas segera kecuali saat grid terbuka; preview RAW lebih dari 12 tempat dari foto saat ini juga dilepas. Foto yang sedang ditampilkan punya jalur dekode RAW sendiri; setelah lompatan jauh ke RAW, thumbnail kecilnya (buram) menggantikan foto sebelumnya sampai preview siap. Angka sebelum/sesudah ada di `PERFORMANCE_REPORT_2026-12.md`.

### 6.5 Panel metadata (F7)

- **Foto** ("Informasi Foto"): kamera (make/model), lensa, ISO, shutter, aperture, focal length, tanggal, ukuran file, dimensi, megapiksel (1 desimal).
- **Video** ("Informasi Video"): durasi, fps, codec video dan audio, bitrate, dimensi, ukuran, tanggal.
- Dua grup baris: File (ukuran, dimensi, megapiksel, tanggal; untuk video juga durasi dan bitrate) dan Kamera (kamera; foto: lensa, ISO, shutter, aperture, focal length; video: fps, codec video dan audio). Nilai kosong ditampilkan "Tidak ada" (EN: "None"). Dimensi dan megapiksel RAW tampil sebagai kerangka "Menghitung…" sampai dihitung dari header JPEG tertanam. Tanggal diformat mengikuti bahasa UI (sejak 2.8.2; sebelumnya selalu `id-ID`). Grup katalog (rating, label, flag) ada di panel kiri (`CatalogPanel`), bukan di panel info.
- Ekstraksi **malas**: hanya foto di jendela persiapan (foto saat ini dan tetangga searah langkah, lihat 6.4), yang paling mendesak dulu dan dilewati bila pengguna sudah pindah; hanya 2 MB pertama untuk gambar (`MAX_HEADER_BYTES`); RAW mendapat satu putaran tambahan untuk dimensi sebenarnya; ter-cache di memori dan DB (debounce 1,5 detik, di-flush saat unmount).
- Ekstraksi gagal → objek default (ukuran file saja) + `console.warn`.
- Metadata video dibaca mesin video dari header: durasi, dimensi, fps, codec, bitrate, tanggal, dan kamera.

### 6.6 Sortir 1–9 (F8)

- Pemicu: tombol angka (atau pintasan kustom), tombol folder di panel kiri (`FolderManager`), atau di ponsel baris tombol satu ketuk per folder (`OneTapSort`, di bawah filmstrip) dan tombol Sort di bar aksi bawah (membuka sheet folder).
- Sukses → catat `fileName → folderId`, tambah `SortOperation` sukses, dorong entri undo, **maju satu foto** (mengikuti filter bila aktif; dijepit di indeks terakhir), simpan ke DB, lalu menyinkronkan koleksi folder di katalog bersama. Foto yang masih diproses diabaikan bila dipicu lagi (auto-repeat tombol atau dobel klik), sehingga tidak ada salinan ganda atau kegagalan palsu.
- Gagal → tercatat sebagai operasi `success:false`, error ditampilkan (banner error sesi), **tidak maju**. Folder tujuan tak ditemukan: "Folder target tidak ditemukan".
- Menyortir ulang foto yang sudah tersortir ke folder lain **diizinkan**: pemetaan ditimpa, salinan lama di folder sebelumnya **tidak** dihapus.
- Maju tidak melewati foto yang sudah tersortir; gunakan `U` untuk itu.

### 6.7 Mode Copy dan Cut (F9)

| Mode               | Perilaku                                                                                         | Undo                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| **Copy (default)** | File asli tetap di folder akar; salinan ditulis ke folder tujuan dengan `createWritable`         | Menghapus salinan berdasarkan `createdName`           |
| **Cut (opsional)** | Memakai `handle.move()` native bila ada, jika tidak salin lalu hapus asal                        | Memindahkan file kembali ke akar dengan nama aslinya  |

Mode disimpan di DB dan dipilih lewat tab di `FolderManager`.

### 6.8 Nama file anti-tabrakan (F10)

`getUniqueFileName` menambah akhiran sebelum ekstensi: `foto.jpg → foto_1.jpg → foto_2.jpg`. File tanpa ekstensi: `README → README_1`. Nama yang benar-benar ditulis disimpan sebagai `createdName` agar undo tepat sasaran. **Tidak ada file yang pernah ditimpa.**

### 6.9 Undo (F11) dan lompat ke belum disortir (F12)

- Tumpukan undo: maks **20** entri, di memori saja, dibersihkan saat folder dimuat ulang. **Satu batch = satu entri.** Tidak ada redo.
- Pemicu: `Ctrl/Cmd+Z` atau tombol Undo (nonaktif bila tumpukan kosong). Setelah undo, indeks kembali ke `anchorIndex` entri.
- Menghapus sebuah folder membuang entri undo miliknya, jadi folder tujuan selalu dikenal saat undo. Langkah yang gagal dibatalkan dihitung: banner "Sebagian gagal diurungkan (N)"; kegagalan menyeluruh: toast "Tidak dapat mengurungkan aksi terakhir". Ctrl+Z kedua saat undo masih berjalan diabaikan (agar entri yang sama tidak dibatalkan dua kali). Undo mode Copy juga membuang entri katalog untuk salinan itu.
- Setelah reload, sortir yang dipulihkan dari DB **tidak bisa di-undo**.
- `U` / tombol "Belum disortir" maju ke foto belum tersortir berikutnya (melingkar). Jika semua tersortir: alert hijau "Semua N foto sudah disortir 🎉".

### 6.10 Kelola folder tujuan (F13)

- Folder tujuan adalah **sub-folder nyata** yang dibuat di folder akar (`getDirectoryHandle(name, {create:true})`).
- Nama kosong → "Folder N". Duplikat ditolak tanpa membedakan huruf besar/kecil. Sub-folder yang sudah ada di folder akar tetapi bukan folder sortir NATA tidak pernah "diadopsi": ditolak dengan toast "Folder bernama "X" sudah ada di project".
- **Validasi nama** (`folder-name.ts`) menolak: kosong setelah trim; > 200 karakter; `.` atau `..`; karakter `\ / : * ? " < > |`; karakter kontrol U+0000–U+001F; berakhir titik atau spasi; nama perangkat Windows `CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9` (dengan atau tanpa ekstensi). Spasi dan tanda hubung boleh.
- Pintasan `1`–`9` diberikan otomatis ke 9 folder pertama; folder ke-10 dan seterusnya tanpa pintasan (klik saja). Pintasan **bisa diganti** per folder ke tombol lain (satu karakter, tanpa modifier), kecuali tombol yang dicadangkan (`U`, `P`, `X`, `Space`, panah, `Esc`, `Enter`, `Tab`, `?`) atau yang sudah dipakai folder lain. Nomor otomatis **tidak diatur ulang** setelah penghapusan. `P` dan `X` kini milik katalog: folder lama yang masih memakainya tetap ada tetapi kehilangan pintasan saat proyek dibuka (toast "P dan X kini milik katalog. Pilih pintasan baru untuk: …").
- 7 warna preset siklus lewat token `--folder-1`…`--folder-7` (kelas `bg-folder-1`…`bg-folder-7`), ditambah **warna kustom** yang dipilih di pemilih warna (sel kustom berbentuk cincin pelangi di popover folder) dan disimpan sebagai `#rrggbb` kanonik (huruf kecil, enam digit) di `folders[].color`. `bg-folder-8` (netral/stone) adalah warisan: masih dibaca dan ditampilkan, juga menjadi warna cadangan untuk nilai tak dikenal, tetapi tidak lagi ditawarkan. `normalizeFolderColor` memetakan warna lama `bg-*-500` ke token baru dan merapikan hex (huruf besar dan tiga digit menjadi enam digit kecil) saat dibaca; file tidak ditulis ulang sampai penyimpanan berikutnya. Warna kustom dicat lewat `style` inline hanya setelah lolos regex ketat `#rrggbb` (`folderPaint`, `src/shared/lib/paint.ts`), dengan teks hitam atau putih yang lebih terbaca. Warna dan pintasan tiap folder bisa diganti dari popover folder.
- **Pemilih warna** (`ColorPicker`, `src/shared/components/ui/color-picker.tsx`; komponen design system `design-system/components/ColorPicker`): kartu 232 px dengan area saturasi/kecerahan, slider hue, kolom hex (3 atau 6 digit, dengan atau tanpa `#`), dan pipet bila peramban punya `EyeDropper`. Pratinjau langsung; warna disimpan sekali saat pointer dilepas, Enter, atau hasil pipet. Escape menutup dan mempertahankan yang sudah disimpan (hanya pratinjau langsung yang dibuang). Keyboard: panah 1 unit, Shift+panah 10. Target sentuh 44 px. Baris Label di panel katalog memakai pemilih yang sama (Tidak ada + 5 preset + sel kustom).
- **Menghapus folder** (`clearSortFolder`, `file-ops.ts`) hanya membersihkan file yang berasal dari NATA: salinan (mode Copy) dihapus, file hasil Cut dikembalikan ke folder akar dengan nama unik; folder dihapus bila kosong, bila ada isi lain (sub-folder, file tak dikenal) folder tetap ada dengan toast info. Tombol hapus membuka dialog konfirmasi dulu (fokus awal pada "Keep folder"); tidak bisa di-undo setelah dikonfirmasi. Pemetaan dan entri undo folder itu ikut dibuang. _(Sebelumnya `removeEntry(..., {recursive:true})` menghapus seluruh isi; OBSOLETE per 2.8.x.)_
- Saat resume, folder yang tercatat tapi hilang di disk dilewati dengan toast "Folder X tidak ditemukan, dilewati", dan pemetaannya dibuang.

### 6.11 Multi-select dan batch sort (F14)

- Cara memilih: kotak centang di pojok kiri-atas thumbnail (muncul saat hover atau fokus, selalu tampak di layar sentuh); **Shift+klik** (rentang — jika item yang diklik sudah terpilih, seluruh rentang dibatalkan); tekan lama di layar sentuh; `Ctrl/Cmd+A` (grid; menekan lagi membatalkan semua); `Esc` membersihkan (grid). Rentang dan Pilih semua hanya menghitung foto yang lolos filter. Tidak ada lagi tombol "Pilih belum disortir".
- Saat ada seleksi, tombol angka atau tombol folder menyortir **seluruh seleksi** (tanpa maju), lalu seleksi dibersihkan. Kegagalan per file tercatat sebagai operasi gagal; ringkasan "N file diproses, M gagal".
- Di ≥ 720 px, `BatchActionBar` (komponen `SelectionBar`) melayang di tepi bawah grid dan tidak ikut bergulir: "N dipilih", satu menu "Salin ke folder" / "Pindahkan ke folder" (daftar folder dengan pintasan; bila belum ada folder, ajakan membuatnya), dan tombol bersihkan. Di ponsel, bar aksi bawah berubah menjadi "N dipilih · Sort · Batal"; di atasnya muncul dock `SelectionDock` berisi baris tombol folder satu ketuk dan, melayang di atas grid, ikon rating/flag/label; semuanya berlaku untuk seluruh seleksi (satu ketukan pada folder menyortir semuanya, lalu seleksi dan dock hilang).

### 6.12 Filmstrip, grid, dan filter (F15, F33)

- **Single view:** `ContentViewer` + `Filmstrip` (virtual scroll horizontal, otomatis memusatkan foto saat ini). Di ponsel, tanda katalog (`MarksBar`: bintang, Dipilih / Tanpa flag / Ditolak, lingkaran label) melayang di tepi bawah foto (foto potret jadi memenuhi area); tombol bulat kecil di atas strip menyembunyikan atau menampilkan filmstrip; saat foto di-zoom, tanda dan strip menyingkir dan alat zoom muncul. Di desktop/tablet (≥ 720 px) tanda diberikan lewat panel kiri (`CatalogPanel`, di bawah folder).
- **Filter** adalah tombol Filter di top bar (semua ukuran layar, mode single dan grid; berwarna aksen dan bertitik kecil selama filter aktif). Ia membuka menu `FilterPopover` berjudul "Filter" dengan Reset di sebelah judul selama filter aktif: deret ikon bintang (rating minimum; bintang yang sama lagi menghapus), Flag (Dipilih / Tanpa flag / Ditolak; yang aktif ditekan lagi = semua), lingkaran Label (beberapa warna sekaligus; "Custom" cocok dengan label hex mana pun), chip Belum disortir, dan baris Folder (chip folder sortir sebagai carousel satu baris yang digeser ke samping; foto di salah satu folder terpilih tampil; memilih folder mematikan Belum disortir). Menu tetap terbuka saat memilih karena beberapa filter bisa aktif sekaligus. Filter mempersempit viewer, grid, filmstrip, dan navigasi; foto yang baru saja ditandai dan keluar dari filter tetap tampil sampai pengguna pindah. Bila tak ada foto yang cocok, tampil keadaan kosong "tidak ada foto cocok" dengan tombol reset. Tidak ada lagi hitungan "N dari M" maupun Reset di bawah foto atau grid. Filter disimpan per proyek di `localStorage` perangkat ini (tidak masuk katalog atau DB).
- **Grid:** divirtualisasi per baris (`useVirtualizer`; hanya baris dekat viewport ada di DOM, tiap baris diukur). Kolom: 2 (default, HP), 3 (≥ 640 px), 4 (≥ 768 px), 5 (≥ 1280 px); semua sel berukuran sama (gambar dipotong ke 3:2) dan cukup besar untuk dinilai (sekitar 130 px atau lebih). Filmstrip: item 144 x 96 px di desktop (strip 112 px) dan 96 x 64 px di HP (strip 80 px). _(Paginasi `PAGE_SIZE = 60` + IntersectionObserver: OBSOLETE sejak 2.8.0.)_ Klik thumbnail membuka single view. Saat grid dibuka kembali, ia di-scroll ke foto yang sedang aktif (hanya viewport grid, bukan halaman). Di ponsel grid dipakai untuk bertindak pada banyak foto sekaligus: tanpa seleksi ia turun sampai bar bawah tanpa tombol folder; bar bawah hanya Sort dan pengalih ke Single (Previous/Next hanya di single view).
- **Thumbnail:** nama file di bawah gambar (grid), chip folder di kiri-bawah dengan warna dan nama folder bila tersortir (`FolderChip`), chip tanda katalog di kanan-atas sejajar kotak centang (`ThumbMarks`; versi ringkas bila sel < 120 px), cincin aksen 2 px bila saat ini atau terpilih (garis 1 px abu-abu bila tidak); placeholder ikon + label format untuk video / non-previewable; kerangka pemuatan tanpa shimmer (shimmer memperlambat decode viewer). Klik membuka foto; Shift+klik memilih rentang; Ctrl/⌘+klik toggle; tekan lama (sentuh) memilih.

### 6.13 Zoom, pan, loupe (F16)

| Aspek       | Nilai                                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------- |
| Skala       | 1× – 5× (`MIN_SCALE`/`MAX_SCALE`)                                                              |
| Roda mouse  | Zoom (`scale -= deltaY * 0.0015 * scale`)                                                      |
| Dobel klik/tap | Toggle 1× ↔ 2×                                                                              |
| Drag        | Pan, hanya saat sedang zoom                                                                    |
| Pinch       | Zoom di layar sentuh                                                                           |
| Swipe 1 jari| Navigasi, hanya saat tidak zoom: foto mengikuti jari, lalu pindah bila lewat 50 px atau kibasan cepat (≥ 0,11 px/ms), jika tidak kembali |
| Tombol      | Satu pil `CanvasToolbar` di pojok kanan bawah: persen zoom, −/+ (langkah 0,5), dan Fit; di ponsel hanya muncul saat foto di-zoom |
| Loupe       | Lingkaran 176 px, 2,5×, mengikuti kursor, **desktop saja** (`md:block`), hilang saat zoom transform |

Zoom melewati 1× pada foto RAW, HEIC, TIFF, JPEG 2000, atau JPEG XL (bila didekode mesin) meminta versi yang lebih detail satu kali (lihat 6.4). Format lain tidak punya langkah ini.

### 6.14 Log operasi, statistik, tema, bantuan, PWA

- **Log operasi** (panel detail, "Log Terakhir"): UI menampilkan 3 operasi terakhir, tiap baris berupa ikon (centang = disalin, gunting = dipindah, silang = gagal; ikon punya nama aksesibel), nama file dan di bawahnya "ke <folder>" (atau pesan error bila gagal), serta waktu relatif di kanan. DB menyimpan hingga 50 (ring buffer). Tiap catatan: `photoName, folderId, folderName, mode, success, error?, timestamp`. Bila kosong tampil "Foto yang kamu urutkan akan tercantum di sini."
- **Progres dan statistik:** `ProgressBar` di atas kanvas berisi dua bar berlabel dan berpersen: "Foto n/total" (posisi saat ini) dan jumlah tersortir. Panel Statistik berisi bar progres sortir, lalu baris Total, Disortir, Sisa, sukses, dan gagal (gagal hanya muncul bila > 0).
- **Tema:** `dark | light`, **default dark**; disimpan di `localStorage["nata-sort-theme"]`; atribut `data-theme` pada `<html>` (bersama `data-accent` dan `data-reduce-motion`) dipasang sebelum cat pertama oleh `src/app/theme-init.ts` (disajikan same-origin sebagai `/theme-init.js`, CSP tidak dilonggarkan; nilai tersimpan divalidasi, jatuh ke default gelap) yang juga menyetel `<meta name="theme-color">` (`#232323` gelap, `#FAFAFA` terang = `--surface-1`). Suite hanya punya dua tema: `ThemeProvider` bertipe `dark | light`, nilai lama "system" dianggap default gelap, dan tidak ada opsi mengikuti OS. Aksen (`nata` teal, `rona`, `kala`) dan "Kurangi animasi" (`data-reduce-motion`, menolkan `--motion`) juga disimpan di localStorage (`nata-sort-accent`, `nata-sort-reduce-motion`).
- **Tombol bantuan dan Pengaturan** (dua tombol ikon di kanan top bar): tombol `?` bernama "Keyboard shortcuts" bila membuka Pintasan; di bawah 1080 px dengan proyek terbuka dan layout papan ketik ia menjadi menu "Shortcuts and help" (Show/Hide details, Keyboard shortcuts); di layout ponsel (< 720 px atau tanpa mouse/trackpad) menjadi tombol Show/Hide details langsung (ikon `?`), dan tanpa proyek tidak ada. Pintasan global: `?` membuka Pengaturan di tab **Pintasan**, `Ctrl/Cmd+,` membuka Pengaturan (di **Tentang**); keduanya diabaikan saat mengetik atau di dalam dialog. Tombol Pengaturan selalu mendarat di **Tentang** (sejak 2.10.0 tidak lagi mewarisi tab sebelumnya).
- **Dialog Pengaturan** (`SettingsPanel.tsx`): tab **Tentang** (app, versi, versi DB, proyek, ringkasan dan privasi, tombol Suite workflow, **Install NATA**, tautan GitHub, keterangan lisensi yang menyebut FFmpeg, LibRaw, dan DNG), **Tampilan** (Bahasa EN/ID, Tema Terang/Gelap, Aksen NATA/RONA/KALA, Kurangi animasi, dan sakelar "Tampilkan petunjuk pintasan" untuk legenda pintasan, yang hanya ditawarkan pada layout papan ketik), **Pintasan** dan **MCP** (keduanya hanya bila `(min-width: 720px) and (pointer: fine)`; di layout ponsel kedua tab tidak ditawarkan dan tab yang diminta jatuh ke Tentang; lihat di bawah) dan **Changelog** (timeline dari `CHANGELOG.md`, virtual scroll via `@tanstack/react-virtual`, dimuat lazy; bila chunk gagal diunduh jatuh ke pesan "tidak tersedia" tanpa menutup proyek). Dialog dimuat malas saat pertama dibuka. Tersedia juga dialog **Suite workflow** (4 langkah: Sortir, Edit, Video, agen AI opsional; judul langkah NATA dan RONA menaut ke aplikasinya, KALA berlabel "Coming soon"); tombolnya ada di Tentang. Lebar ≥ 640 px: daftar tab vertikal di kiri; lebih sempit: baris tab horizontal di atas; di bawah 640 px dialog tampil sebagai sheet bawah yang ditutup dengan menarik kepalanya ke bawah. Rute `/help` sudah dihapus; navigasi utama otomatis tersembunyi selama hanya ada satu rute.
- **Katalog bersama dan MCP (2.8.0):** rating (`Shift+1`…`5`, `Shift+0` menghapus), label warna (`Shift+6`…`9` = merah, kuning, hijau, biru; ungu dipilih dari panel) dan flag pick/reject (`P`/`X`) disimpan di `.creative-suite.json` (cadangan `.creative-suite.json.bak`, ditulis hanya lewat `src/core/catalog/services/catalog.service.ts`; `schemaVersion` 2: file v1 masih dibaca dan ditulis ulang sebagai v2, build yang hanya mengenal v1 membukanya read-only, versi di atas 2 read-only) sehingga RONA dan KALA melihatnya; menekan rating, label, atau flag yang sama lagi menghapusnya. Tiap folder tujuan adalah koleksi di katalog. Ada banner kerusakan katalog (dengan pemulihan), dialog "file mana ini?" untuk entri ambigu, dialog perubahan koleksi dari app lain, dan banner "proyek berubah di luar NATA" (Muat ulang / Pertahankan punyaku; selama banner tampil tidak ada simpan otomatis). Server MCP (`mcp/server.ts`, nama server `nata`, `bun run mcp`; paket disajikan di `<origin>/mcp`, dengan `ws` sebagai satu-satunya dependensi runtime dan Node >= 24) terhubung ke tab terbuka lewat WebSocket loopback `41174` (default; Pengaturan > MCP punya sakelar, status, dan kolom port 1024–65535; mati secara default, hanya desktop; satu tab sekaligus, satu panggilan sekaligus). Alat: lihat [Bagian 6.16](#616-server-mcp-f32).
- **Toast:** `StatusIndicator` (kanan-bawah desktop, tengah-bawah di atas bar aksi di ponsel); dua live region (polite, dan assertive untuk error); tidak mengambil fokus; jeda saat hover/fokus; sukses hilang dalam 3 detik, **error bertahan sampai ditutup**, loading sampai dibersihkan; maks 3; toast kembar hanya tampil sekali; tombol tutup. Error yang menghentikan aksi (mis. sortir gagal) tampil sebagai banner error sesi di atas halaman (`ErrorBanner`, dari `SessionLayout`).
- **Indikator aktivitas:** spinner (memuat / menyimpan), centang hijau (tersimpan), silang merah (gagal) + pesan ("Memindahkan x…", "x selesai", diam = "Tersimpan"). Di ≥ 720 px ia ada di kiri **status bar**; di bawah itu ia pindah ke top bar (kiri tombol Filter), dan di sana pesan hanya muncul saat ada aktivitas (sukses hilang dalam 3 detik). Gagal menetap sampai diklik atau operasi berikutnya dimulai. Dipakai oleh pesan berikon `file`/`db` (sortir, undo, simpan DB, baca project); toast untuk sisanya.
- **Status bar (≥ 720 px, 24 px, elemen `footer`):** indikator aktivitas di kiri; jumlah foto, sisa belum disortir, jumlah terpilih di kanan.
- **Tab Pintasan:** `ShortcutsList` (daftar yang dibangun `buildShortcutGroups`, dikelompokkan: Sortir, Rating dan label, Navigasi, Pilih foto, Umum; memuat `Esc`, `Ctrl/Cmd+,` dan `?`), diekspor dari modul `shortcuts-help` dan dirender oleh `SettingsPanel` (modul `settings`). **Legenda** `ShortcutHelp` di bawah kanvas (hanya layout papan ketik ≥ 1080 px) menampilkan tiga entri: sortir ke folder (1–9), sebelumnya/berikutnya (panah), Undo; bisa disembunyikan (tombol X) dan dihidupkan lagi di Pengaturan > Tampilan (`nata-sort-shortcut-hints`).
- **PWA:** `registerType: "prompt"` (service worker baru menunggu sampai pengguna menerima banner pembaruan; tanpa `skipWaiting`); banner pembaruan hanya menawarkan **Muat ulang** (tanpa "Nanti"; dinonaktifkan selama ada simpan berjalan) dan router mengembalikan pengguna ke halaman yang sama; manifest standalone (`id: /`, `launch_handler: navigate-existing`, kategori photo/utilities), `theme_color`/`background_color` `#1C1C1C`, ikon 192/512 + maskable 512 (ubin ink `#111111` dengan mark NATA), 4 tangkapan layar WebP untuk dialog pasang (`public/screenshots/`: sort dan grid, desktop 1280x800 dan ponsel 780x1688; di luar precache); Workbox precache `js, css, html, wasm, svg, png, ico, woff2` dengan batas 10 MB per file (mesin video 3,3 MB masuk; total ≈ 8,6 MB); `navigateFallback: /index.html` dengan denylist `/assets/`, `/mcp`, dan path ber-ekstensi; service worker didaftarkan lewat `virtual:pwa-register` di `src/shared/stores/pwa.store.ts` (tanpa skrip inline, menjaga CSP); `/mcp` dikecualikan dari precache dan fallback navigasi. PWA nonaktif saat dev. `public/robots.txt` melarang semua crawler.
- **Mobile / tablet:** tata letak mengikuti lebar: ≥ 1080 px tiga kolom; 720–1079 px panel folder + kanvas dengan panel detail melayang dari kanan; < 720 px layout ponsel dengan panel sebagai sheet (dilepas dengan menarik kepalanya ke bawah; sheet folder menempel di atas bar aksi dan tidak modal, jadi foto dan pintasan tetap bekerja). `MobileActionBar`: di single view Previous, Sort, pengalih Single/Grid, Next; di grid hanya Sort dan pengalih (dengan seleksi: "N dipilih", Sort, Batal). Detail foto dibuka dari tombol `?`.

### 6.15 Persistensi dan resume (F18)

- File `.nata-sort-db.json` di dalam folder yang dibuka, JSON ber-indentasi 2 spasi, `version: "2.0"`.
- **Tidak ada timer autosave**: setiap mutasi langsung ditulis. Metadata di-debounce 1,5 detik.
- Saat dibuka: folder, pemetaan, mode, `currentIndex` (dijepit), dan log operasi dipulihkan.
- Hapus file DB = proyek direset.
- Skema selengkapnya di [Bagian 11.5](#115-skema-database-nata-sort-dbjson).

### 6.16 Server MCP (F32)

- **Server** (`mcp/server.ts`, stdio; stdout hanya protokol, log ke stderr): nama server `nata`, versi `1.0.0`. Env: `NATA_MCP_PORT` (1024–65535, default 41174), `NATA_MCP_ORIGINS` (origin tambahan, dipisah koma, untuk uji), `MCP_CALL_TIMEOUT_MS`. Origin tab yang diterima: `https://nata.frama.my.id`, `http://localhost:5174`, `http://127.0.0.1:5174`. Pesan WebSocket dari tab dibatasi 2 MiB; satu tab sekaligus (tab kedua ditutup dengan kode 4001), satu panggilan sekaligus; batas waktu panggilan 120 detik, dan `progress` dari tab memulai ulang batasnya.
- **Alat** (`mcp/tools/register.ts`, 10): `get_status`, `list_folders`, `list_photos` (filter `unsorted`, `folder`, `min_rating`, `label` termasuk `custom`, `flag`; halaman `limit` ≤ 1000, default 200), `set_marks` (rating 0–5, label preset / `none` / `#rrggbb` huruf kecil, flag; tidak tercakup undo), `plan_sort` (pratinjau tanpa perubahan), `sort_photos`, `set_move_mode`, `create_folder`, `delete_folder`, `undo`. Pilihan foto: `photos` (nama, ≤ 5000) **atau** `where` (`unsorted`, `folder`, `min_rating`, `label`, `flag`), tidak keduanya. `list_folders`, `list_photos`, dan `set_marks` juga bekerja tanpa tab bila `project_path` diberikan (membaca disk lewat `mcp/disk.ts`); sisanya butuh tab NATA dengan proyek terbuka (kode galat `NO_TAB`, `NO_PROJECT`, `NOT_FOUND`, `INVALID`, `BUSY`, `DENIED`, `FAILED`). Ada juga sumber daya `nata://project` dan dua prompt (`sort_by_rating`, `separate_rejected_photos`).
- **Konfirmasi manusia** lewat MCP elicitation (tidak ada parameter untuk melewatinya; klien tanpa elicitation = `DENIED`): mode Cut, menyortir lebih dari 20 foto sekaligus, `set_move_mode` ke cut, dan `delete_folder` (hanya file yang ditaruh NATA).
- **Sisi tab** (`features/mcp-bridge`, `AgentBridge` di `SessionLayout`): klien WebSocket yang mencoba tersambung ulang (jeda 1, 2, 5, 10 detik) selama sakelar Pengaturan > MCP menyala; tiap panggilan menjalankan aksi UI yang sama (layar berubah, undo berlaku) dan menulis log audit `.nata-sort-mcp-log.jsonl` (maks 1.000 baris, string dipotong) di folder proyek. Saat sakelar mati tidak ada yang diunduh atau dibuka. Catatan: CSP produksi hanya mengizinkan `ws://127.0.0.1:41174` dan `ws://localhost:41174`, jadi port lain yang diisi di Pengaturan hanya berfungsi di dev atau bila CSP diperlebar (disimpulkan dari konfigurasi; belum diuji).

---

## 7. User flows

### 7.1 Alur utama

1. Buka aplikasi di browser Chromium → klik **"Buka folder"**.
2. Beri izin lewat picker OS.
3. Aplikasi memindai file level atas, memuat atau membuat DB, mengekstrak tanggal (progres tampil), lalu mengurutkan kronologis.
4. Pengguna membuat folder tujuan (otomatis mendapat pintasan dan warna).
5. Pengguna melihat foto dan metadatanya, lalu menekan `1`–`9`.
6. Copy menduplikasi, Cut memindahkan; aplikasi maju otomatis dan menyimpan.
7. `U` melompat ke file belum disortir; bila semua selesai muncul state "Semua N foto sudah disortir 🎉".
8. `Ctrl/Cmd+Z` membalik sortir terakhir kapan pun.

### 7.2 Alur batch

Grid → centang / Shift+klik / tekan lama (sentuh) / `Ctrl+A` → pilih folder dari menu "Salin/Pindahkan ke folder" di bar bawah grid (atau, di tampilan single, tekan angka; di ponsel ketuk folder di dock) → seluruh seleksi disortir sebagai **satu** langkah undo → seleksi dibersihkan.

### 7.3 Edge flows

| Situasi                                  | Perilaku                                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Picker dibatalkan                        | Kembali diam ke state kosong                                                                     |
| Folder tanpa file yang didukung          | Banner error "Tidak ada foto yang didukung di …"; tetap di layar awal                             |
| Buka `/project/<id>` langsung (refresh)  | Izin masih berlaku: dibuka otomatis; jika tidak layar "Izinkan akses dan lanjutkan"; id tak dikenal atau gagal dibuka: kembali ke `/` |
| Browser tak didukung                     | Toast + pesan untuk memakai Chrome/Edge/Opera                                                    |
| DB tidak ada                             | Dibuat baru tanpa peringatan                                                                     |
| DB korup / bentuk salah / versi beda     | Toast ("Database rusak, dibuat ulang" / "Format database tidak valid, dibuat ulang" / "Database versi X tidak kompatibel, dibuat ulang"), file lama disalin dulu ke `.nata-sort-db.unreadable-<waktu>.json` (toast), baru DB baru dibuat; bila salinan gagal atau versi DB lebih baru dari 2.0, file tidak diganti dan sesi tidak menyimpan ke file itu |
| Folder tercatat hilang                   | Dilewati dengan toast; pemetaannya dibuang                                                       |
| Decode RAW gagal                         | Dicatat, tidak diulang; tampil "Preview tidak tersedia"                                          |
| Sortir gagal                             | Operasi gagal tercatat, error tampil, tidak maju                                                 |
| Sortir ulang foto tersortir              | Pemetaan ditimpa; salinan lama tetap di disk                                                     |
| Pindah rute saat ada foto                | Dialog in-app penjaga keluar halaman (Tetap di sini / Tinggalkan)                                |
| Proyek diubah di luar NATA (app lain, editor, agen) | Banner "Project diperbarui di luar NATA" (Muat ulang / Pertahankan punyaku); simpan otomatis dijeda selama banner tampil |
| Versi app baru siap (PWA)                | Banner "Muat ulang" di bawah top bar; menutup folder yang sedang disortir, progres sudah tersimpan |
| Chunk halaman gagal dimuat               | Dilempar ke `RouteErrorBoundary` ("Halaman ini mengalami kesalahan")                             |
| Error render fatal                       | `GlobalErrorBoundary` ("Terjadi kesalahan", "Coba lagi", "Muat ulang")                           |
| Tulis DB gagal                           | Toast "Gagal menyimpan data" / "Gagal update folder" / "Gagal update mode" (tulis metadata gagal diam-diam) |

---

## 8. Keyboard dan interaksi

### 8.1 Tabel pintasan

| Tombol                  | Aksi                                         | Cakupan                              |
| ----------------------- | -------------------------------------------- | ------------------------------------ |
| `1`–`9` (default; bisa diganti per folder) | Sortir ke folder dengan pintasan itu (seluruh seleksi bila ada) | **Single view saja**    |
| `→`                     | Foto berikutnya                              | Single view                          |
| `←`                     | Foto sebelumnya                              | Single view                          |
| `Space`                 | Foto berikutnya (`preventDefault`)           | Single view                          |
| `U` / `u`               | Lompat ke belum disortir berikutnya          | Single view                          |
| `Ctrl/Cmd+Z`            | Undo (dua kali beruntun saat undo berjalan diabaikan) | Single view                 |
| `Shift+1`…`5` / `Shift+0` | Rating 1–5 / hapus rating (katalog); angka yang sama lagi = hapus | Single, grid, filmstrip |
| `Shift+6`…`9`           | Label merah, kuning, hijau, biru (katalog; ungu dari panel); label yang sama lagi = hapus | Single, grid, filmstrip |
| `P` / `X`               | Flag pick / reject (katalog); flag yang sama lagi = hapus; tombol bertahan (repeat) diabaikan | Single, grid, filmstrip |
| `Ctrl/Cmd+A`            | Pilih / batal pilih semua                    | **Grid saja**                        |
| `Esc`                   | Bersihkan seleksi (juga menutup panel detail melayang) | **Grid saja** (panel detail: 720–1079 px) |
| `Shift+klik`            | Pilih rentang (toggle)                       | Thumbnail, single dan grid           |
| `Enter`                 | Tambah folder                                | Di dalam input nama folder           |
| Roda mouse / dobel klik | Zoom                                         | Area gambar                          |
| Geser ≥ 50 px           | Navigasi                                     | Layar sentuh, tidak saat zoom        |
| Pinch / drag / dobel tap| Zoom / pan / toggle 2×                       | Layar sentuh                         |
| `?`                     | Buka Pengaturan di tab Pintasan (juga tombol `?` di top bar) | Di mana saja (di layout ponsel tab Pintasan tidak ada, jadi Tentang yang terbuka) |
| `Ctrl/Cmd+,`            | Buka Pengaturan (tab Tentang; juga tombol Pengaturan) | Di mana saja                  |

### 8.2 Kapan pintasan diabaikan

- Fokus berada di `<input>`, `<textarea>`, atau `contenteditable`.
- Fokus berada di dalam dialog atau sheet **modal** (`data-modal="true"`; `isInsideModal`). Sheet folder ponsel yang menempel di bar aksi tidak modal, jadi pintasan tetap bekerja saat ia terbuka.
- `e.defaultPrevented` sudah true.
- `Ctrl`, `Meta`, atau `Alt` ditekan (kecuali `Z` dan `A` sesuai tabel).

> **Catatan penting:** pintasan sortir/navigasi didaftarkan oleh `ContentViewer`, sehingga **tidak aktif di grid view**. Di grid hanya `Ctrl/Cmd+A`, `Esc`, dan pintasan katalog (`Shift+angka`, `P`, `X`) yang bekerja.

---

## 9. Format yang didukung

Pencocokan berdasarkan ekstensi terakhir, tidak peka huruf besar/kecil. Hanya ekstensi terdaftar yang dipindai. Format baru **hanya** ditambah di registri `src/core/media/constants/` (pencarian ekstensi dan `isPreviewable` di `src/core/media/helpers/file-formats.helpers.ts`).

| Kategori          | Ekstensi                                                                                      | Preview                              |
| ----------------- | --------------------------------------------------------------------------------------------- | ------------------------------------ |
| JPEG              | `.jpg .jpeg .jpe .jfif`                                                                       | Ya                                   |
| PNG / GIF / WebP / AVIF | `.png` `.gif` `.webp` `.avif`                                                           | Ya (GIF beranimasi diputar)          |
| BMP               | `.bmp .dib`                                                                                   | Ya                                   |
| JPEG XL           | `.jxl`                                                                                        | Ya (browser, selain itu mesin NATA)  |
| TIFF              | `.tiff .tif`                                                                                  | Ya, didekode di perangkat            |
| JPEG 2000         | `.jp2 .j2k .j2c`                                                                              | Ya, didekode di perangkat            |
| Vektor / ikon     | `.svg` `.ico`                                                                                 | Ya (SVG via `<img>` blob)            |
| HEIC / HEIF       | `.heic .heif .hif`                                                                            | Ya, didekode di perangkat            |
| RAW Canon         | `.cr2 .cr3 .crw`                                                                              | Dekoder RAW                          |
| RAW Nikon         | `.nef .nrw`                                                                                   | Dekoder RAW                          |
| RAW Sony          | `.arw .arq .srf .sr2`                                                                         | Dekoder RAW                          |
| RAW Fuji          | `.raf`                                                                                        | Dekoder RAW                          |
| RAW Panasonic     | `.rw2 .raw`                                                                                   | Dekoder RAW                          |
| RAW Olympus       | `.orf`                                                                                        | Dekoder RAW                          |
| RAW Pentax        | `.pef .ptx`                                                                                   | Dekoder RAW                          |
| RAW Leica / DNG   | `.dng .rwl`                                                                                   | Dekoder RAW                          |
| RAW Hasselblad    | `.3fr .fff`                                                                                   | Dekoder RAW                          |
| RAW Sigma         | `.x3f`                                                                                        | Dekoder RAW                          |
| RAW Samsung, Phase One, Leaf, Mamiya, Minolta, Epson, Kodak | `.srw .iiq .mos .mef .mrw .mdc .erf .dcr .kdc .sti`                                           | Dekoder RAW                          |
| RAW GoPro         | `.gpr`                                                                                        | Dekoder RAW (VC-5 RGGB/GBRG)         |
| Video             | `.mp4 .m4v .webm .ogv .mov .qt .avi .wmv .mkv .flv .mpeg .mpg .mpe .vob .ts .mts .m2ts .3gp .3g2 .mxf .360 .insv .lrv` | Ya: browser atau pemutar NATA         |

Catatan:

- `.ts` diperlakukan sebagai MPEG Transport Stream (video), sehingga file TypeScript di sebuah folder akan ikut terdeteksi.
- Fungsi bernama `isSupportedImage` juga meloloskan video.
- Kategori internal: `standard | raw | vector | video | other`.

---

## 10. Aturan bisnis dan batas (constants)

| Konstanta                           | Nilai           | Arti                                                | Lokasi                                              |
| ----------------------------------- | --------------- | --------------------------------------------------- | --------------------------------------------------- |
| `MAX_UNDO`                          | 20              | Kedalaman undo                                      | `core/project/constants/project.constants.ts`       |
| `MAX_OPERATIONS`                    | 50              | Log operasi tersimpan                               | `core/db/constants/db-state.constants.ts`           |
| Operasi tampil di UI                | 3               | Baris log                                           | `features/inspector/components/OperationLog.tsx`    |
| `MAX_SORTED_ENTRIES`                | 100.000         | Batas pemetaan saat load                            | `core/db/constants/db-state.constants.ts`           |
| `MAX_METADATA_ENTRIES`              | 100.000         | Batas cache metadata saat load                      | `core/db/constants/db-state.constants.ts`           |
| `MAX_COLLECTION_FILES`              | 100.000         | Batas file per koleksi katalog                      | `core/db/constants/db-state.constants.ts`           |
| `MAX_FOLDERS`                       | 1.000           | Batas folder di DB                                  | `core/db/constants/db-state.constants.ts`           |
| `DB_VERSION`                        | `"2.0"`         | Versi skema (kebijakan versi di 11.5) | `core/db/constants/db-state.constants.ts`       |
| `MAX_NAME_LENGTH` (folder)          | 200             | Karakter nama folder                                | `core/folders/constants/folder-name.constants.ts`   |
| Folder berpintasan otomatis / warna | 9 / 7           | Pintasan otomatis `folders.length < 9 ? length + 1 : null`; warna `FOLDER_COLORS[length % 7]` = token `--folder-1`…`--folder-7`, atau hex kustom (`--folder-8` warisan) | `core/session/services/folders.service.ts`, `core/project/constants/project.constants.ts` |
| Worker ekstraksi tanggal (`METADATA_CONCURRENCY`) | 8 | Paralel saat scan                                 | `core/project/constants/project.constants.ts`       |
| `RAW_THUMB_CONCURRENCY`             | 3               | Antrean thumbnail RAW di latar belakang             | `core/session/constants/raw.constants.ts`           |
| `RAW_KEPT_AROUND`                   | 12              | Preview RAW yang dipertahankan di sekitar foto saat ini | `core/session/constants/raw.constants.ts`       |
| `FULL_RAW_DELAY_MS`                 | 250 ms          | Lama preview lembut bertahan sebelum dekode penuh LibRaw | `core/session/constants/raw.constants.ts`      |
| `AHEAD` / `BACK_RUN` / `RUN_GAP_MS` | 3 / 2 / 600 ms  | Jendela persiapan: langkah ke depan, langkah mundur berturut-turut sebelum berbalik, jeda maksimum antarlangkah | `core/session/constants/window.constants.ts` |
| `BIG_PHOTO_MP` / `FILMSTRIP_KEPT`   | 12 MP / 16      | Foto besar hanya melihat satu langkah ke depan; sel filmstrip yang URL-nya dipertahankan | `features/editor/components/EditorView/constants/photo-window.constants.ts` |
| `WARM_PARALLEL` / `WARMED_KEPT`     | 2 / 12          | Decode pemanasan paralel / gambar hangat yang dipertahankan | `features/viewer/components/ContentViewer/constants/warm.constants.ts` |
| `COLLECTION_SYNC_DELAY_MS`          | 400 ms          | Debounce sinkron koleksi folder ke katalog          | `core/session/constants/session.constants.ts`       |
| Debounce persist metadata (`METADATA_PERSIST_DEBOUNCE_MS`) | 1.500 ms |                                              | `core/project/constants/project.constants.ts`       |
| `MAX_HEADER_BYTES`                  | 2 MB            | Bagian awal gambar yang dibaca EXIF                 | `core/media/constants/metadata.constants.ts`        |
| `MAX_FULL_DECODE_BYTES`             | 80 MB           | Batas dekode penuh libraw                           | `app/platform/raw-decoder.ts`                       |
| `MAX_CANDIDATE_BYTES`               | 40 MB           | Per kandidat JPEG tertanam                          | `app/platform/raw-embedded.ts`                      |
| Kandidat JPEG divalidasi (jalur cadangan) | 6         | Hanya bila header tak terbaca atau tanpa worker     | `app/platform/raw-decoder.ts`                       |
| `SHARP_PREVIEW_MIN_WIDTH`           | 800 px          | Ambang "tajam"                                      | `app/platform/raw-decoder.ts`                       |
| `MAX_PREVIEW_DIM`                   | 2048 px         | Sisi terpanjang preview ter-cache                   | `app/platform/raw-decoder.ts`                       |
| `RAW_THUMB_DIM`                     | 512 px          | Thumbnail filmstrip/grid                            | `app/platform/raw-decoder.ts`                       |
| `LIBRAW_TIMEOUT_MS`                 | 20.000 ms       | Per langkah libraw                                  | `app/platform/raw-decoder.ts`                       |
| `LONG_PRESS_MS`                     | 450 ms          | Tekan lama di thumbnail = pilih                     | `features/gallery/components/Thumbnail/constants/thumbnail.constants.ts` |
| Retry decode gambar                 | 2               |                                                     | `features/viewer/components/ContentViewer/hooks/usePhotoLoad.ts` |
| `PAGE_SIZE` grid                    | 60              | OBSOLETE (2026-12-13): grid kini virtual scroll     | —                                                   |
| `LOUPE_SIZE` / `LOUPE_ZOOM`         | 176 px / 2,5×   |                                                     | `features/viewer/constants/loupe.constants.ts`       |
| `MIN_SCALE` / `MAX_SCALE`           | 1 / 5           |                                                     | `features/viewer/constants/zoom.constants.ts`       |
| `SWIPE_THRESHOLD` / `SWIPE_VELOCITY` | 50 px / 0,11 px/ms | Swipe pindah foto bila jarak atau kecepatan terlewati | `features/viewer/constants/zoom.constants.ts`    |
| `MAX_MESSAGE_BYTES` (WebSocket MCP) | 2 MiB           | Batas satu pesan jembatan                           | `mcp/bridge.ts`                                     |
| Toast tersimpan / kedaluwarsa       | 3 / 3 detik     | Hanya sukses; error menetap sampai ditutup; loading menetap | `shared/stores/status.store.ts`            |
| Port jembatan MCP (loopback WebSocket) | 41174 (bawaan; bisa diubah 1024–65535 di Pengaturan > MCP) | Hanya 41174 tercantum di `connect-src` CSP | `Dockerfile`, `firebase.json`, `mcp/`   |
| Batas file precache PWA             | 10 MB           | Mesin video 3,3 MB; total ≈ 8,6 MB              | `vite.config.ts`                                    |
| Port server / healthcheck           | 8080 / `/healthz`|                                                    | `Dockerfile`                                        |

---

## 11. Arsitektur ringkas

### 11.1 Layout kode (tiga lapisan, satu arah)

Mesin headless (`src/core`) tidak tahu React, DOM, i18next, maupun zustand-react; `src/app` adalah adaptor yang memberinya port browser dan mengikatnya ke React; `src/features/*` hanya menggambar UI.

```
src/
  core/       MESIN (TypeScript murni; `tsconfig.core.json` tanpa lib DOM). Hanya pintu `index.ts` tiap mesin yang boleh diimpor dari luar:
    ports/      @/core/ports: FolderPort, KeyValuePort, RecordStorePort, DecoderPort, Notice/CoreError, configureCore
    (tiap mesin datar dan berstruktur sama: constants/, types/, helpers/, services/, stores/ + index.ts; ditegakkan `check:structure`)
    project/    @/core/project: model domain dasar (tipe PhotoFile/SortFolder/..., warna, log audit, penghitung simpan, project.constants.ts)
    catalog/    @/core/catalog: katalog bersama `.creative-suite.json` (tanda, pencocokan, pelacakan pindah)
    collections/ @/core/collections: tiap folder tujuan sebagai koleksi di katalog
    db/         @/core/db: DB proyek `.nata-sort-db.json` (stores/project-db.store.ts, stores/db-session.store.ts = antrean tulis) dan pembaca DB RONA/KALA
    files/      @/core/files: operasi file pada handle (nama unik, tulis, pindah, assign)
    folders/    @/core/folders: validasi nama dan pintasan folder
    recent/     @/core/recent: proyek terbaru untuk layar awal
    media/      @/core/media: registry format (constants/file-formats.constants.ts, helpers/file-formats.helpers.ts), services/metadata.service.ts (ExifReader, fakta video), types
    session/    @/core/session: createSession() menyusun seluruh sesi sortir (state, subscribe, actions, events) dari 19 service (`*.service.ts`: project-open, project-scan, project-lifecycle, navigation, assign, undo, folders, selection, filter, marks, metadata, raw-preview, raw-queue, raw-thumbnails, catalog-sync, catalog-moves, collection-sync, collection-apply, notice); helpers (filter, selectors, window = jendela persiapan, memo, raw), constants, types
  app/        adaptor dan composition root: App.tsx, main.tsx, theme-init.ts, config/i18n.config.ts,
              binding/useSessionFacade.ts (sesi → hook React), routes/{routes.tsx,SessionLayout.tsx,session-context.ts,with-session.tsx,feature-routes.ts,
              route-discovery.ts,route-fallbacks.tsx}, platform/* (port browser: folder-picker, raw-decoder, recents, decoder, browser),
              session/{install,notices}.ts (memasang port dan menerjemahkan notice jadi toast), i18n/index.ts, errors/GlobalErrorBoundary,
              layouts/{MainLayout,Navbar,ProjectMenu}, providers/AppProviders, styles/{globals.css,tokens.css}, tests/ (tes unit app)
  features/
    (satu folder per modul: index.ts sempit = API publik, README.md, folder per jenis seperti components/hooks/helpers, locales/, tests/)
    welcome/  rute "/" (`pages/WelcomePage`, nav "Sortir", order 0; layar "sorter" yang sama dengan project, satu sesi dari `SessionLayout`): layar awal, daftar proyek terbaru (`RecentProjects`, `RecentRow`), "lanjutkan proyek": WelcomeView, ResumeProject, RenameProjectDialog
    project/  rute "/project/:projectId?": `pages/ProjectPage` menerima `session` lewat props; hook `useProjectPage` merangkai sinkron URL, buka ulang proyek, penjaga keluar (`LeaveDialog`), peringatan tutup tab, transisi tutup; tanpa API publik
    editor/   ruang kerja setelah folder terbuka: EditorView (tata letak, pintasan, bar aksi ponsel, StatusBar, ProgressBar, panel folder, batch bar, SelectionDock, OneTapSort, jendela persiapan `usePhotoWindow`)
    viewer/   foto besar: ContentViewer (zoom, geser, loupe, swipe, keyboard)
    gallery/  GridView (virtual scroll) dan Filmstrip; Thumbnail (FolderChip, ThumbMarks, ThumbImage, tekan-lama)
    catalog/  CatalogPanel, MarksBar, FilterPopover, dialog dan banner katalog bersama
    folders/  FolderManager (folder tujuan, pintasan, warna, mode pindah)
    inspector/ MetadataPanel, OperationLog, Stats
    mcp-bridge/ AgentBridge (jembatan tab ↔ server MCP; hook useAgentBridge); UI-nya (tab MCP, ConnectAgent) ada di `settings`
    shortcuts-help/ ShortcutsList, ShortcutHelp
    settings/ SettingsDialog (tab Tentang, Tampilan, Pintasan, MCP, Changelog), HelpControl, McpTab/ConnectAgent/PortField
    suite-workflow/ SuiteWorkflowDialog
    media/    tanpa UI/rute: hanya pemformat tampilan (helpers/metadata-format.helpers.ts); API publik di index.ts
  shared/     components/{ui (primitif in-house di atas Base UI), brand (NataMark, BootSplash), feedback (StatusIndicator, ActivityIndicator, UpdateBanner)},
              lib/{utils.ts (cn), app-config.ts, photo-url.ts, catalog-marks.ts, label-keys.ts, format-time.ts, project-picker.ts, validation-text.ts, useMediaQuery.ts, activity.ts, useActivity.ts, usePendingSaves.ts, keys.ts, modal.ts, haptics.ts},
              stores/{status,project,pwa,mcp,settings-dialog,view-mode,shortcut-hints}.store.ts, types/{route,file-system}.types.ts, components/theme-provider.tsx
  test/       preload dan pembantu `bun test` (dom-setup.ts, setup.ts, vite-syntax.ts, node-env.ts, global-mocks/ untuk File System Access, dst.)
  types/      vite-env.d.ts
mcp/          server MCP (server.ts, bridge.ts, tools/, disk.ts, node-folder.ts, confirm.ts, errors.ts, tests/); dibangun ke dist/mcp oleh scripts/build-mcp.ts
scripts/      check-architecture, check-structure (+ structure-core/feature/rules), check-contrast, check-tokens (+ token-literals-baseline.json), check-coverage (+ coverage-baseline.json), source-scan, build-mcp, bench/
oxlint/       plugin aturan kustom `nata/*` (`plugin.ts`, `structure.ts`)
sonarqube/    perkakas dev SonarQube lokal (setup.sh, scan.sh, export-issues.ts, ISSUES.md; kredensial di `sonarqube/.env`, tidak masuk repo)
design-system/  salinan panduan suite (referensi, hanya-baca; hanya lib/ masuk build Docker)
```

String UI: `locales/{en,id}.json` di folder yang memakainya (19 folder), didaftarkan oleh `src/app/i18n/index.ts` lewat glob `/src/**/locales/*.json`; mesin tidak berisi teks, hanya kode notice yang diterjemahkan adaptor. _(`src/shared/i18n` OBSOLETE sejak 2026-12-13.)_

**Aturan impor** (ditegakkan oleh oxlint dan `scripts/check-architecture.ts`): `shared` tidak boleh mengimpor `features`/`app`; fitur tidak boleh mengimpor `app`; lintas fitur harus lewat `@/features/<nama>` (`index.ts`); kode di luar `src/core` hanya mengimpor lewat pintu tiap mesin (`@/core/<mesin>`); `src/core` tidak mengimpor apa pun di luar dirinya (DOM-free dipaksa `tsconfig.core.json`); siklus impor dilaporkan. Satu override di `.oxlintrc.json` per folder `src/features/*`; tes `oxlint-rules.test.ts` gagal bila fitur baru belum punya override.

**Route discovery:** `import.meta.glob("/src/features/*/routes.ts", {eager:true})` → `collectFeatureRoutes`. Tiap rute `{path, lazy, title?, nav?{label,order}}`; rute tak valid/duplikat dicatat `[routes]` lalu dilewati; halaman dimuat malas. Rute yang meminta sesi (`session: true`) dikelompokkan di bawah satu `SessionLayout` (membuka satu sesi, memasang `AgentBridge` dan banner error, membuangnya saat URL meninggalkan semua rute sesi); `with-session.tsx` memberi tiap halaman sesi itu sebagai prop. Menghapus folder fitur menghapus rutenya. Navbar menampilkan tautan hanya bila rute bernavigasi > 1.

### 11.2 State

| Rumah state                    | Isi                                                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Sesi mesin `createSession()` (`core/session/services/session.service.ts`, penyusun ±130 baris di atas 19 service) | `photos`, `currentIndex`, `folders`, `sortedPhotos`, `moveMode`, `operations`, `undoStack`, `rawPreviewUrls`, `metadataByKey`, status loading/error, filter katalog; `subscribe`, `actions`, dan `events`. **Handle tak pernah masuk state ter-persist.** `app/binding/useSessionFacade.ts` (±150 baris) hanya mengikatnya ke React; `useFileSystem` dan `save.store` sudah tidak ada |
| Zustand `status.store` (+ `project`, `pwa`, `mcp`, `settings-dialog`, `view-mode`, `shortcut-hints`) | Toast: `{id, type idle/loading/success/error/info, message, icon db/folder/file/save}`; maks 3; `dismissStatus(id)`; duplikat (tipe + pesan sama) menggantikan yang lama. `project.store` menyimpan permintaan tutup proyek (animasi tutup) |
| `ThemeProvider` + localStorage | Tema, aksen, kurangi animasi (nilai tersimpan divalidasi; default gelap, aksen NATA)                              |
| `.nata-sort-db.json`            | State durable per folder                                                                                         |

### 11.3 Alur data

```
showDirectoryPicker (app/platform/folder-picker)  ──► FolderPort
   └─ session: revoke URL lama, reset antrean/undo
   └─ initProjectDatabase  ──► baca/validasi/sanitize .nata-sort-db.json (atau buat baru)
   └─ scan level atas ─► filter ekstensi terdaftar ─► blob URL (bila previewable)
   └─ ekstrak tanggal (8 worker, hanya yang belum ter-cache) ─► urut kronologis
   └─ pulihkan folder (by name), mode, index, operasi
        │
        ▼
 Tampilkan foto saat ini ─► metadata malas (jendela persiapan) ─► [RAW? DecoderPort → app/platform/raw-decoder, sesuai kebutuhan]
        │
 Tekan 1–9 ─► getUniqueFileName ─► Copy: tulis salinan │ Cut: handle.move() / salin+hapus
        │          └─► catat SortOperation, dorong undo, maju, enqueue tulis DB (+ katalog/koleksi)
        ▼
 Ctrl/Cmd+Z ─► Copy: hapus createdName │ Cut: pindah balik ke akar ─► kembalikan index
```

Mesin melaporkan hasil lewat `events` dan `Notice` (kode, bukan teks); `app/session/notices.ts` menerjemahkannya menjadi toast atau indikator aktivitas.

### 11.4 Layanan dan utilitas utama

| Modul                                         | Peran                                                                                     |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `core/session/services/session.service.ts` (`createSession`)   | Penyusun sesi sortir dari service-nya (scan, urutan, sortir/undo, folder, seleksi, filter, katalog, RAW, jendela persiapan); satu-satunya pemilik state sesi |
| `core/db/stores/project-db.store.ts`, `db-session.store.ts` | Baca/sanitize/tulis DB; antrean penulis tunggal (`enqueue`/`writeChain` di `db-session.store.ts`); semua mutasi lewat `mutateDatabase()` |
| `core/db/helpers/project-db.helpers.ts`               | Pembaca hanya-baca DB RONA/KALA (`readProjectDb`); `db-state.helpers.ts` untuk keadaan awal dan sanitasi |
| `core/files/services/file-ops.service.ts`              | `getUniqueFileName`, `writeFileTo`, `applyAssign` (copy/cut), `clearSortFolder`           |
| `core/folders/helpers/folder-name.helpers.ts`         | `validateFolderName` → `{ok, name}` atau `{ok:false, code, params?}` (kode i18n yang diterjemahkan UI)   |
| `core/media/constants/file-formats.constants.ts`, `core/media/helpers/file-formats.helpers.ts` | Registry format dan pencarinya (`getFileFormatInfo`, `isPreviewable`, `isSupportedImage`) |
| `core/media/services/metadata.service.ts`                      | ExifReader untuk gambar, `DecoderPort.videoInfo` untuk video, `parseCaptureDate`                     |
| `features/media/helpers/metadata-format.helpers.ts` | Pemformat tampilan metadata (UI saja)                                                     |
| `app/platform/raw-decoder.ts`, `raw-embedded.ts`, `worker-pool.ts`, `raw-preview.worker.ts` | `decodeRawImage`, `decodeRawThumbnail`; pemindai JPEG tertanam, orientasi EXIF, kolam worker (adaptor `DecoderPort`) |
| `app/platform/image-decoder.ts`, `image-decode.worker.ts`, `video-*.ts`, `engines/` | Preview HEIC, TIFF, JPEG 2000, JPEG XL; thumbnail, fakta, dan pemutar video; mesin WASM vendored |
| `shared/stores/status.store.ts`               | Toast; helper biasa untuk kode non-React                                                  |
| `shared/lib/useMediaQuery.ts`                 | Hook media query; panel desktop/sheet dirender di satu tempat saja                        |
| `core/catalog/services/catalog.service.ts`     | Satu-satunya jalur tulis katalog bersama `.creative-suite.json` (+ `.bak`); tanda di `marks.service.ts`, pelacakan pindah di `track.service.ts`, log audit di `core/project/services/audit.service.ts` |
| `core/recent/services/recent.service.ts`, `app/platform/recents.ts` | Proyek terbaru di IndexedDB `nata-recent-projects` (logika di mesin, penyimpanan di adaptor) |
| `features/mcp-bridge/*`, `mcp/*`              | Jembatan WebSocket tab ↔ server MCP; alat `list_photos`, `plan_sort`, `sort_photos`, dst. alat didaftarkan di `mcp/tools/register.ts`; `mcp/node-folder.ts` adalah `FolderPort` di atas `node:fs`; `mcp/disk.ts` (server MCP tanpa tab) menulis katalog dan log audit lewat kode mesin yang sama |

### 11.5 Skema database `.nata-sort-db.json`

```jsonc
{
  "version": "2.0",
  "folders": [{ "id": "uuid", "name": "Keep", "shortcut": "1", "color": "bg-folder-1", "createdAt": 0 }],
  "sortedPhotos": { "IMG_0001.jpg": "<folderId>" },   // kunci = nama file, bukan indeks
  "moveMode": "copy",                                  // "copy" | "cut"
  "currentIndex": 0,
  "operations": [{ "photoName": "", "folderId": "", "folderName": "", "mode": "copy",
                   "success": true, "error": "", "timestamp": 0 }],
  "metadataCache": { "IMG_0001.jpg": { /* PhotoMetadata */ } },
  "collectionSnapshots": { "<folderId>": { /* terakhir ditulis NATA ke katalog */ } },
  "stats": { "totalPhotos": 0, "sortedCount": 0, "successOperations": 0, "failedOperations": 0 },
  "timestamp": 0
}
```

- **Tidak ada handle atau objek `File`** yang disimpan.
- **Penulis tunggal:** setiap mutasi adalah read-modify-write lewat `enqueue`/`writeChain`; task yang gagal tidak membuat rantai macet. Pembaruan sortir menggabungkan delta (`sortedPatch`), tidak menimpa total. Tulis: `createWritable → write → close`.
- **Jalur load:** `JSON.parse` (try/catch) → `isValidState` → cek versi → `sanitizeState`.
- **`sanitizeState`:** membuang kunci `__proto__`, `constructor`, `prototype` (objek null-prototype via `safeRecord`); membatasi koleksi (lihat Bagian 10); memaksa `moveMode` menjadi `"cut"` hanya bila tepat `"cut"`; `currentIndex` bilangan bulat ≥ 0.
- **Kebijakan versi:** tidak ada migrasi; versi lebih lama = DB baru, tetapi file lama disalin dulu ke `.nata-sort-db.unreadable-<waktu>.json`. DB dari versi mayor **lebih baru** tidak pernah ditimpa (sesi tanpa simpan). Nama file lama `nata-sort-db.json`, `nata-photo-db.json`, `photo-sorter-db.json` dibaca otomatis lalu disimpan sebagai `.nata-sort-db.json`. _(Catatan lama "`photo-sorter-db.json` tidak dibaca": OBSOLETE.)_

---

## 12. Keamanan dan privasi

### 12.1 Model kepercayaan

- Tidak ada logika aplikasi di server → tidak ada permukaan injeksi, SSRF, autentikasi, atau sesi.
- Tidak ada egress ke internet: `connect-src` dibatasi `'self' blob: data:` plus WebSocket loopback `ws://127.0.0.1:41174` dan `ws://localhost:41174` untuk jembatan MCP (opsional, mati secara default; hanya origin NATA yang diterima server).
- Akses file dibatasi pada folder yang dipilih pengguna.
- **Input tak tepercaya:** file media, `.nata-sort-db.json` (ada di folder yang dapat ditulis pengguna), nama folder yang diketik, dan rantai pasok dependensi.
- Tanpa cookie, tanpa rahasia, tanpa `dangerouslySetInnerHTML`/`innerHTML`/`eval`; React meng-escape semua output.

### 12.2 Content-Security-Policy

Diterapkan oleh nginx (`add_header ... always` di `Dockerfile`) dan identik di `firebase.json`:

```
default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self';
img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self' data:;
style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval';
worker-src 'self' blob:; connect-src 'self' blob: data: ws://127.0.0.1:41174 ws://localhost:41174; manifest-src 'self';
upgrade-insecure-requests
```

`script-src` tanpa `unsafe-inline`/`unsafe-eval` (hanya `wasm-unsafe-eval` untuk WASM). `style-src 'unsafe-inline'` adalah risiko yang diterima (Tailwind dan gaya runtime).

### 12.3 Header lain

| Header                                | Nilai                                           |
| ------------------------------------- | ----------------------------------------------- |
| Cross-Origin-Opener-Policy            | `same-origin`                                   |
| Cross-Origin-Embedder-Policy          | `require-corp`                                  |
| Cross-Origin-Resource-Policy          | `same-origin`                                   |
| Strict-Transport-Security             | `max-age=63072000; includeSubDomains; preload` (efektif hanya via HTTPS) |
| Referrer-Policy                       | `no-referrer`                                   |
| X-Content-Type-Options                | `nosniff`                                       |
| X-Frame-Options                       | `DENY`                                          |
| X-Permitted-Cross-Domain-Policies     | `none`                                          |
| X-DNS-Prefetch-Control                | `off`                                           |
| X-Download-Options                    | `noopen`                                        |
| Origin-Agent-Cluster                  | `?1`                                            |
| X-XSS-Protection                      | `0`                                             |
| Permissions-Policy                    | Menolak 19 fitur (camera, microphone, geolocation, usb, serial, payment, midi, dst.); hanya `fullscreen=(self)` dan `picture-in-picture=(self)` diizinkan |

Cross-origin isolation (COOP+COEP+CORP) dibutuhkan agar worker WASM dapat memakai `SharedArrayBuffer`.

### 12.4 Kontrol sisi klien

- `sanitizeState` / `safeRecord` dan batas koleksi (Bagian 11.5).
- `validateFolderName` (Bagian 6.10).
- Dekode dibatasi (Bagian 10): header EXIF 2 MB, kandidat 40 MB, 80 MB dekode penuh, timeout 20 detik, worker di-terminate.
- SVG hanya via `<img src=blob:>`; blob URL dicabut saat reload/unmount.
- Log operasi bebas handle. Default Copy; tak pernah menimpa; semua bisa di-undo.

### 12.5 Dependensi dan pelaporan

- `bun audit` bersih per 2.8.2 (`minimatch` dipin `>=11.0.10` lewat `overrides`, GHSA-3924-r96c-gp9w; sebelumnya `pnpm audit` per docs v2.0.1, OBSOLETE). Advisory yang sudah ditutup: ExifReader GHSA-h64w-w9pr-82m4 (HIGH, tag ICC `mluc` buatan) dan GHSA-rr89-w3h9-m66j (MODERATE, dekompresi metadata tak terbatas). CLI `shadcn` dipindah ke devDependencies.
- Override transitif dev-only ada di `overrides` pada `package.json` (sejak migrasi ke bun, 2026-12-03, dirilis di v2.8.1).
- Image produksi tidak memuat Node maupun paket npm: hanya nginx dan hasil build statis.
- **Pelaporan:** GitHub private advisory; `public/.well-known/security.txt` (RFC 9116) dengan `Expires: 2027-01-01`, `Preferred-Languages: id, en`. **Perlu diperbarui sebelum Januari 2027.**
- **Rekomendasi operator:** pin image dengan digest, jalankan Trivy/`docker scout`, hanya HTTPS, pertimbangkan HSTS preload, jangan tambah sumber lintas-origin ke CSP.

---

## 13. Deployment dan operasi

### 13.1 Opsi deployment

| Opsi                       | Perintah / catatan                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **A. Docker Compose (disarankan)** | `docker compose up -d --build` → http://localhost:8080                                                     |
| B. Docker biasa            | `docker build -t nata-sort .` lalu `docker run --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -p 8080:8080 nata-sort` |
| C. Firebase Hosting        | `bun run build` lalu `firebase deploy --only hosting` (site `nata-sort` di `firebase.json`, proyek `frama-web-21` di `.firebaserc`; `public: dist`, header identik dengan konfigurasi nginx, HTTPS bawaan sehingga HSTS efektif) |
| D. Dari source             | `bun run build; bun run preview` (hanya untuk uji lokal; bukan jalur produksi)                                            |

### 13.2 Dockerfile (2 tahap)

1. **build** — `oven/bun:1.5.0-alpine` (tanpa Node), salin `package.json` + `bun.lock`, `bun install --frozen-lockfile`, `bun run --bun build`. Dari `design-system/` hanya `lib/` yang masuk konteks build (kontrak jembatan MCP dan rute dev diimpor `vite.config.ts`, `src/`, `mcp/`). `bun run build` juga mengemas server MCP ke `dist/mcp` (`scripts/build-mcp.ts`).
2. **runtime** — `nginxinc/nginx-unprivileged:alpine`; konfigurasi nginx lengkap ditulis lewat heredoc ke `/etc/nginx/conf.d/default.conf`; `dist` disalin ke `/usr/share/nginx/html`; berjalan non-root; `EXPOSE 8080`; `HEALTHCHECK` tiap 30 s (timeout 5 s, start 10 s, 3 retry) menjalankan `wget -q --spider http://127.0.0.1:8080/healthz`.

Repo hanya berisi `Dockerfile` dan `docker-compose.yml` untuk deployment; folder `server/` sudah dihapus.

### 13.3 docker-compose.yml (pengerasan)

Service `web` (image `nata-sort:latest`, container `nata-sort`), `restart: unless-stopped`, port `8080:8080`, `read_only: true`, tmpfs `/tmp` (16 MB; pid dan file sementara nginx), `no-new-privileges`, `cap_drop: ALL`, batas 1,0 CPU / 128 MB (cadangan 32 MB), log `json-file` 10 MB × 3. Tidak ada `init` maupun variabel lingkungan.

Compose juga memuat tiga service **dev** di bawah profil `development` (tidak ikut `docker compose up` biasa; hanya terikat ke `127.0.0.1`): `sonarqube` (`sonarqube:26.9.0.129388-community`, port 9000, volume data/extensions/logs), `sonar-scanner` (`sonarsource/sonar-scanner-cli:12.2`), dan `sonarqube-mcp` (`sonarsource/sonarqube-mcp`, 8081/mcp). Dipakai lewat `bun run sonar:setup` (satu kali), `bun run sonar` (pindai `src`, `mcp`, `scripts` dengan cakupan lcov; kebijakan 0 issue, pengecualian harus berupa `// NOSONAR: alasan`), dan `bun run sonar:export` (tulis `sonarqube/ISSUES.md`); token ada di `sonarqube/.env` (tidak masuk repo). `.dockerignore` mengeluarkan `sonarqube/`, `docs/`, `.env*`, dan isi `design-system/` selain `lib/` dari konteks build.

### 13.4 Variabel lingkungan

Kontainer **tidak membaca env var apa pun** (`PORT`, `HOST`, `STATIC_DIR`, `TRUST_PROXY`, `NODE_ENV` sudah tidak ada). Port 8080 dan direktori `/usr/share/nginx/html` tertanam di konfigurasi nginx pada `Dockerfile`.

Aplikasi front-end sendiri **tidak membaca env var** dan tidak punya rahasia.

### 13.5 Perilaku server (nginx)

- `server_tokens off`; kompresi gzip (nginx standar tanpa brotli).
- Semua header keamanan dideklarasikan sekali di level `server` dengan `always` (sebuah `location` yang mendeklarasikan ulang `add_header` akan menghapus header turunan, jadi tidak ada yang melakukannya). `Cache-Control` berasal dari `map $uri $cache_control` dan tanpa `always`, sehingga 404 tidak pernah `immutable`.
- Hanya `GET`/`HEAD` (selain itu 405).
- `/healthz` → `ok`; `/.well-known/security.txt` disajikan sebagai berkas biasa; `/mcp` (paket npm server MCP hasil build) disajikan apa adanya dengan `expires -1` (`Cache-Control: no-cache` tanpa `add_header`, agar header keamanan tetap berlaku).
- `.wasm` → `application/wasm` (dari `mime.types`); `.webmanifest` → `application/manifest+json` (lewat `location` eksplisit).
- `/assets/*` immutable setahun (`public, max-age=31536000, immutable`); HTML, `sw.js`, manifest → `no-cache`.
- Fallback SPA (`try_files $uri /index.html`) untuk navigasi; path di bawah `/assets/` atau ber-ekstensi yang tak ada → 404 asli.
- HSTS selalu dikirim; browser hanya memberlakukannya lewat HTTPS.
- Kontainer berbicara HTTP biasa: terminasikan TLS di edge (Cloudflare, load balancer, Caddy, Traefik).

### 13.6 Verifikasi dan troubleshooting

```bash
curl -sSD - http://localhost:8080/ -o /dev/null     # periksa header
curl http://localhost:8080/healthz                  # → ok
curl -X POST http://localhost:8080/ -i              # → 405
curl -i http://localhost:8080/assets/x.js           # → 404
```

| Gejala                                   | Penyebab / tindakan                                                                          |
| ---------------------------------------- | -------------------------------------------------------------------------------------------- |
| "SharedArrayBuffer is not defined"       | COOP/COEP hilang atau dibuang proxy. Pastikan `self.crossOriginIsolated === true`.            |
| Video tidak bisa diputar atau tanpa detail | File rusak, atau codec yang harus didekode perangkat dan perangkat tidak bisa (nama codec ditampilkan). |
| Folder tak bisa dibuka                   | Bukan Chromium, atau bukan secure context (butuh HTTPS atau localhost).                      |
| Progres hilang setelah rename ke NATA    | Tidak perlu tindakan: `nata-sort-db.json`, `nata-photo-db.json`, dan `photo-sorter-db.json` dibaca otomatis lalu disimpan ulang sebagai `.nata-sort-db.json`. |

---

## 14. Desain dan UX

### 14.1 Prinsip UI

Tema **"Calm Light"** (nuansa keluarga RONA; aksen dan mark milik NATA). Konten adalah antarmuka: chrome tenang, abu **netral murni** (R=G=B), garis 1 px, panel datar (tanpa gradient, glow, glass, atau blur), satu aksen dipakai hemat (aksi utama, seleksi, progres; hover selalu abu), angka tabular, tidak ada teks di bawah 12 px, gerak singkat dan tenang, **gelap secara default**. Font **Inter Variable** self-hosted (`@fontsource-variable/inter`, di-bundle same-origin) sehingga `font-src 'self' data:` tetap cukup. Ikon hanya `lucide-react`. Spesifikasi lengkap: [`UI-Design.md`](UI-Design.md).

### 14.2 Token tema (`src/app/styles/tokens.css`)

Komponen hanya memakai token (tanpa literal warna); `bun run check:contrast` menghitung ulang pasangan kontras WCAG 2.2 dan gagal bila ada literal hex/rgb/hsl/oklch di komponen. `globals.css` memetakan token ke Tailwind (`@theme inline`) dan menyimpan alias nama shadcn lama (`primary`→`--accent`, `card`→`--surface-2`, `muted`→`--surface-3`, dst.).

| Token                     | Gelap                         | Terang                        | Pakai                                   |
| ------------------------- | ----------------------------- | ----------------------------- | --------------------------------------- |
| `--bg` / `--canvas`       | `#1C1C1C` / `#141414`         | `#F3F3F3` / `#E6E6E6`         | Latar app / kanvas konten               |
| `--surface-1/2/3`         | `#232323` `#2C2C2C` `#363636` | `#FAFAFA` `#FFFFFF` `#EDEDED` | Panel · kartu/dialog · hover/sumur      |
| `--border` / `--border-strong` | `#3B3B3B` / `#7A7A7A`    | `#DADADA` / `#8C8C8C`         | Garis tata letak / batas kontrol        |
| `--fg` `--fg-muted` `--fg-subtle` | `#EDEDED` `#A8A8A8` `#939393` | `#1D1D1D` `#5A5A5A` `#646464` | Teks                              |
| **`--accent`** (NATA)     | **`#14B8A6`** (teal)          | **`#14B8A6`** (teal)          | Warna aksen mentah (ikon, cincin)       |
| `--accent-fill` / `--on-accent` | `#0E8376` / `#FFFFFF`   | `#0E8376` / `#FFFFFF`         | Isi tombol dan penanda aksen, teks di atasnya |
| `--accent-strong`         | `#14B8A6`                     | `#137A6F`                     | Aksen sebagai teks/garis kecil          |
| `--accent-soft` / `--accent-text` | `#213B38` / campuran `accent-strong` 75% + `fg` | `#D5EFED` / idem | Latar lembut / teks beraksen |
| `--success` `--warning` `--danger` | `#4CC38A` `#E5B04A` `#FF7A72` | `#1B7A4B` `#8A5A00` `#C2302A` | Status (warna di ikon, bukan pesan) |
| `--danger-fill`           | `#C62A3A`                     | `#C62A3A`                     | Tombol hapus (teks putih)               |
| `--label-red/yellow/green/blue/purple` | `#FF6B63` `#F2C94C` `#4CC38A` `#6EA8FF` `#B48CFF` | `#D3302A` `#A87800` `#1B7A4B` `#1D63E0` `#7A3FD0` | Label warna katalog |
| `--folder-1…8` / `--on-folder` | ramah-gelap (mis. `#E98AA7`) | `#B3345F` `#8D6420` `#66721A` `#1A6F7E` `#2F5FB0` `#5148B5` `#8D3A98` `#5D6672` / `#FFFFFF` | Warna folder tujuan (7 preset + 1 warisan) |

- **Aksen teal milik NATA** (default; pengguna dapat memilih aksen RONA `#E5533D` atau KALA `#3B82F6` di Pengaturan > Tampilan lewat `data-accent`; token `--accent*` hanya menunjuk ke set aksen terpilih), bukan Ember RONA. Pasangan warna dijaga `bun run check:contrast` (teks ≥ 4,5, elemen UI ≥ 3, termasuk 8 warna folder, label, aksen per aplikasi, dan `--accent-text`); angka rasio dihitung skrip itu, bukan ditulis di sini.
- **Bentuk:** radius 4 / 6 / 8 / 12 / 16 px (`--radius-xs…xl`); tinggi kontrol 32 / 40 / 48 (kecil/biasa/besar) dan 44 untuk sentuh; lapisan z bernama (`--z-base…toast`); bayangan hanya popover/toast (`--shadow-e1`, `0 4px 16px`) dan dialog (`--shadow-e2`, `0 12px 32px`).
- **Gerak:** `--dur-fast` 120 ms, `--dur-base` 180 ms, `--dur-slow` 280 ms; kurva `--ease` `(.2,0,0,1)` hanya untuk perubahan warna, `--ease-out` `(.23,1,.32,1)` untuk masuk/keluar, `--ease-in-out` untuk gerak di layar, `--ease-sheet` untuk sheet; hanya `opacity`/`transform` beranimasi; tekan = skala 0,97. Pengali `--motion` menjadi 0 bila **Kurangi animasi** (pengaturan aplikasi, `data-reduce-motion`) menyala; CSS tidak membaca `prefers-reduced-motion` OS (tidak ditemukan di `src/`).
- **Fokus:** ring dua-tona (`box-shadow` 2 px dalam + 4 px luar) pada `:focus-visible` di semua elemen.
- **Tipe:** body 14/20, label 13–13,5, caption 12 (minimum), judul sambutan 28/34.
- **Meta/PWA:** `<meta name="theme-color">` dipasang `theme-init.ts` = `--surface-1` (terang `#FAFAFA`, gelap `#232323`); manifest `theme_color`/`background_color` `#1C1C1C`.

### 14.3 Layout responsif

| Lebar              | Layout                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| < 720 px           | Layout ponsel, satu kolom; panel folder (sheet dock tak-modal) dan detail (sheet, dari tombol `?`); `MobileActionBar` di bawah (single: Previous, Sort, pengalih Single/Grid, Next; grid: Sort dan pengalih; seleksi: "N dipilih", Sort, Batal); baris `OneTapSort` di bawah filmstrip; tanda katalog melayang di atas foto; swipe 50 px atau kibasan |
| 720–1079 px        | Panel folder + kanvas; panel detail melayang dari kanan lewat menu bantuan                                                          |
| ≥ 1080 px          | 3 panel + status bar 24 px: **folder** (`FolderManager`, `nav`; `CatalogPanel` untuk rating/flag/label di bawahnya), **kanvas** (progres, viewer/grid, filmstrip, legenda pintasan; pengalih Single/Grid ada di top bar), **detail** (`MetadataPanel`, `OperationLog`, `Stats`, `aside`); tiap panel scroll sendiri (breakpoint di `EditorView.tsx`; lebar panel mengikuti `design-system/`) |

- **Top bar** 48 px datar: kiri, mark NATA (tautan ke `/`) dan nama proyek terbuka yang menjadi **satu tombol menu proyek** (Ganti nama proyek…, Ganti proyek › [proyek terbaru lain, maks 8], Tutup proyek; tidak ada tombol Tutup terpisah di lebar mana pun); tengah, pengalih Single/Grid (≥ 720 px; di ponsel ada di bar aksi bawah); kanan, tombol **Filter** (ikon corong; berwarna aksen dan bertitik selama filter aktif; tampil di semua lebar selama proyek terbuka), indikator aktivitas (hanya < 720 px; di ≥ 720 px ada di status bar), tombol bantuan `?`, dan Pengaturan (dengan petunjuk `Ctrl+,`). Wordmark "nata" hanya di layar sambutan. Di layar awal (`/` atau `/project/…` tanpa proyek terbuka) bar transparan hanya berisi tombol ikon (GitHub, bantuan, Pengaturan). **Skip link** paling awal; saat rute berganti, fokus pindah ke `main` (kecuali dialog terbuka) dan judul tab menjadi "<layar> — NATA". **Skip link** paling awal; saat rute berganti, fokus pindah ke `main` (kecuali dialog terbuka) dan judul tab menjadi "<layar> — NATA".
- Panel dirender di satu tempat saja (`useMediaQuery("(min-width: 1080px)")` dan `720px` di `EditorView`), jadi id dan perekaman pintasan tidak ganda. Pengalih Single/Grid memakai `view-mode.store` (shared), sehingga top bar dan bar aksi ponsel membacanya tanpa mengimpor fitur editor.
- Media dibatasi `max-h-[75vh]` (di desktop mengisi kanvas) dengan `object-contain`. Target sentuh 44 px lewat varian `pointer-coarse:`.

### 14.4 State UI

Kosong (mark + "Buka folder untuk mulai" + satu tombol "Buka folder"; blok naik berurutan), memuat (tombol `loading`, toast "Membaca…"), gambar, video, mendekode RAW (foto sebelumnya bertahan dengan chip "Memuat…" sampai foto berikut siap, lalu foto baru fade-in di atasnya), preview tidak tersedia, semua tersortir (alert `success`), error (alert `destructive`), error fatal (ErrorBoundary), 404 ("Halaman tidak ditemukan"). Saat aplikasi dimuat: layar boot (mark NATA di atas bar progres linear indeterminate; salinan statis di `index.html` dengan `<style>` inline, dilanjutkan `BootSplash` sebagai `HydrateFallback`). Dialog, sheet, dan toast beranimasi masuk **dan** keluar.

### 14.5 Komponen UI in-house (`shared/components/ui`)

accordion, action-bar, badge, banner, button, canvas-toolbar, catalog-marks, color-picker, confirm-dialog, dialog, dropdown-menu, empty-state, error-banner, flag-icons, folder-dot, github-link, icon-group, input, kbd, panel-section, progress, scroll-area, segmented-control, select, selection-bar, selection-mark, shortcut-help, spinner, swatch-picker, swatch-radio, switch, tabs, tooltip (di atas primitif **Base UI**, `@base-ui/react`). Tombol: varian `elevated | flat | tonal | outlined` (bawaan) `| text | plain`, warna `neutral | accent | danger`, ukuran `small | regular | large`; prop `icon` (bulat, wajib `label`), `block`, `prependIcon`/`appendIcon`, `loading` (spinner, `aria-busy`, klik diabaikan), dan petunjuk `kbd` di tooltip. `Dialog` memakai **Base UI Dialog** dengan `side="center"` (jadi sheet bawah di < 640 px) `| "left" | "bottom" | "dock"` (sheet menempel dan tak-modal); sheet ditutup dengan menarik kepalanya ke bawah (≥ 96 px atau kibasan); lapisan modal ditandai `data-modal` (dipakai penjaga pintasan). Mark: `shared/components/brand/NataMark` (ubin dengan satu sudut terbuka dan kepingan teal yang jatuh ke tempatnya) + `NataWordmark` ("nata" huruf kecil, outline kustom); kit dan aturan pakai di `brand/` (folder ini). Tanpa dependensi Radix/shadcn; primitif memakai Base UI.

### 14.6 Aksesibilitas

- Ada: `aria-label` pada tombol ikon dan folder, `alt` default nama file, ring fokus dua-tona, dua live region toast, landmark (`banner`, `navigation`, `main`, `complementary`), skip link, target 44 px di sentuh, pengaturan "Kurangi animasi", viewport yang mengizinkan zoom, operasi penuh dengan keyboard.
- **Celah:** audit axe/Lighthouse belum tercatat setelah redesign. _(Switch "Reduce motion" dan pemilih aksen sudah ada di Pengaturan > Tampilan; kontras warna folder kini lewat token `--folder-N`: kedua catatan lama OBSOLETE.)_

### 14.7 Bahasa

Antarmuka dwibahasa (Inggris default, Indonesia) lewat i18next; semua string dari `locales/en.json` dan `locales/id.json` di folder yang memakainya (interpolasi `{nama}`; kunci rata bertitik; fallback `en`; pilihan disimpan di localStorage `lumen-storage`). Salinan Indonesia memakai **"kamu"**. Tanggal di Photo info dan dialog katalog menamai bulan sesuai bahasa UI (sejak 2.8.2).

---

## 15. Kualitas dan pengujian

### 15.1 Skrip (`bun run <nama>`)

Satu toolchain: **bun**. Skrip berjalan di bun (`[run] bun = true` di `bunfig.toml`); skrip repo berupa `.ts`. Vitest, jsdom, Prettier (`.prettierrc`), ESLint, dan pnpm sudah tidak dipakai.

| Skrip                | Perintah                                         |
| -------------------- | ------------------------------------------------ |
| `dev`                | `vite`                                           |
| `build`              | `bun check --no-script -b && vite build && bun scripts/build-mcp.ts` |
| `mcp`                | `bun mcp/server.ts` (server MCP)                 |
| `preview`            | `vite preview`                                   |
| `lint` / `lint:fix`  | `oxlint --deny-warnings --report-unused-disable-directives` / `oxlint --fix` |
| `format` / `format:check` | `bun fmt` / `bun fmt --check .`        |
| `typecheck`          | `bun check --no-script -b`                       |
| `check:architecture` | `bun scripts/check-architecture.ts` (arah impor dan pintu `index.ts`) |
| `check:structure`    | `bun scripts/check-structure.ts` (struktur folder dan ukuran berkas `src/core` + `src/features/*`; berkas ≤ 300 baris, halaman ≤ 120; tanpa daftar pengecualian) |
| `check:contrast`     | `bun scripts/check-contrast.ts` (kontras WCAG + guard literal warna) |
| `check:tokens`       | `bun scripts/check-tokens.ts` (literal token; baseline di `scripts/token-literals-baseline.json`) |
| `check`              | `lint` + `typecheck` + `check:architecture` + `check:structure` + `check:contrast` + `check:tokens` + `test:guards` |
| `test`               | `bun test --parallel --timeout=15000 src mcp`    |
| `test:watch`         | `bun test --watch unit-test integration-test mcp/tests` |
| `test:unit`          | `bun test --parallel --timeout=15000 unit-test`  |
| `test:integration`   | `bun test --parallel --timeout=15000 integration-test` |
| `test:mcp`           | `bun test --parallel --timeout=15000 mcp/tests`  |
| `test:e2e`           | `playwright test`                                |
| `test:all`           | `bun run test && playwright test`                |
| `test:coverage`      | `bun test --parallel --timeout=15000 --coverage --coverage-reporter=lcov src mcp` |
| `check:coverage`     | `bun scripts/check-coverage.ts` (gerbang: tiap area tidak boleh turun dari `scripts/coverage-baseline.json`) |
| `test:guards`        | `bun test ./scripts/check-coverage.test.ts ./scripts/check-structure.test.ts ./scripts/source-scan.test.ts` (tes skrip gerbang) |
| `sonar:setup` / `sonar` / `sonar:export` | `bash sonarqube/setup.sh` / `sh sonarqube/scan.sh` / `bun --env-file=sonarqube/.env sonarqube/export-issues.ts` (SonarQube lokal via Docker; lihat 13.3) |

### 15.2 Strategi pengujian

- Tes diletakkan di samping fitur: `src/**/tests/{unit-test,integration-test,e2e-test}/`.
- **`bun test`** (bun 1.5.0, `--parallel`, timeout 15 s; DOM dari happy-dom): `bunfig.toml` memuat tiga preload (`src/test/vite-syntax.ts` untuk `import.meta.glob`, `src/test/dom-setup.ts` yang memasang happy-dom, `src/test/setup.ts` untuk katalog i18n Inggris dan `cleanup`/`restoreAllMocks`); `pathIgnorePatterns` mengecualikan spec Playwright dan `design-system/`; tes tanpa DOM mengimpor `@/test/node-env` lebih dulu (tes `mcp/tests` memakai `../../src/test/node-env.ts`). `bun fmt` memakai opsi di `[fmt]` pada `bunfig.toml` (tanpa titik koma, lebar 115, tanda kutip ganda); file `*.md` dan `design-system/` tidak diformat. Pembantu ada di `src/test/` (`globals.ts`, `modules.ts`, `mock-module.ts`, `wait.ts`). Mock File System Access ada di `src/test/global-mocks/file-system.ts`.
- **Playwright:** project `chromium` (Desktop Chrome) untuk semua spec dan project `webkit` (iPhone 14) hanya untuk `*.webkit.spec.ts` (uji bahwa app menyatakan browser tak didukung dengan rapi; butuh `playwright install webkit`); `testDir: src`, `fullyParallel`; `webServer` menjalankan `bun run build && bun run preview --port ${E2E_PORT:-4175} --strictPort` (timeout 180 s); di CI `forbidOnly` dan `retries: 1`; trace dipertahankan saat gagal.
- **Cakupan saat ini:** proses lengkap terakhir mencatat **1.766 tes** `bun test` dan **90 spec Playwright**, keduanya lulus, dengan cakupan 100% di delapan area; angka itu diambil dari laporan eksekusi, tidak dijalankan ulang saat dokumen ini diperbarui. Hitungan statis di repo: 20 berkas spec Playwright (hitungan `test(` di berkas spec tidak sama dengan angka 90 dari laporan eksekusi; angka eksekusi yang dipakai).

| Jenis       | Lokasi                                                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit        | `src/**/tests/unit-test/`: mesin (`core/{ports,project,catalog,collections,db,files,folders,recent,media,session}`, termasuk `core/tests/integration-test/headless.test.ts`), adaptor (`app/{binding,platform,session}` dan `app/tests`: app, i18n, route-discovery, route-fallbacks, session-layout, navbar-layout, theme-init, theme-provider, global-error-boundary), fitur (satu `tests/unit-test/<jenis>/` per modul di `features/*`), `shared` (components, lib, stores, lint) |
| Integration | `src/app/tests/integration-test/app-router.test.tsx`, `src/core/db/tests/integration-test/` (DB proyek, termasuk DB eksternal)                  |
| MCP         | `mcp/tests/` (bridge, confirm, contract, disk, node-folder, server, server-main, dst.)                                                                  |
| Guard       | `scripts/check-coverage.test.ts`, `check-structure.test.ts`, `source-scan.test.ts` (`bun run test:guards`)                                              |
| E2E         | `src/**/tests/e2e-test/` (di modul fitur: `catalog` catalog, catalog-follow, filter; `editor` sorting-flow, large-folder, motion, ux-feedback; `folders` custom-color, folder-collections, folder-color, folder-safety; `mcp-bridge` mcp; `project` project-url, close-motion; `viewer` viewer-context; `welcome` recent-projects, welcome; app: navigation, pwa, webkit iOS) |

- **Coverage:** 100% baris di semua delapan area (`core`, `mcp`, `ui`, `app`, `feature-logic`, `hooks`, `shared-lib`, `stores`): `bun run test:coverage` menulis `coverage/lcov.info`, `bun run check:coverage` gagal bila sebuah area turun dari `scripts/coverage-baseline.json`. Yang tidak dihitung (`scripts/check-coverage.ts`): `src/app/main.tsx`, berkas tes dan `src/test/`, `*.d.ts`, barrel `index.ts`, dan modul tipe-saja (`*.type(s).ts`).
- **Gerbang statis:** `bun run check` (oxlint dengan aturan kustom `nata/*`, warning menggagalkan; typecheck `bun check --no-script -b` atas empat proyek TypeScript `app`, `node`, `mcp`, `core`; `check:architecture`; `check:structure`; `check:contrast`; `check:tokens`; `test:guards`), `bun fmt --check` (`format:check`), `bun audit`.
- **Pemeriksaan manual** _(`TDD.md`)_: alur buka folder, Copy/Cut dengan tabrakan `_1` yang dipaksa, undo kedua mode, penolakan nama folder, jalur RAW, reset DB akibat korup/downgrade.

### 15.3 Definition of Done

`bun run lint` dan `bun run build` lulus; `bun audit` bersih (penuh dan `--prod`); privasi terjaga; input tetap zero-trust; header/CSP utuh; keselamatan data terjaga; kegagalan terkurung pada satu file; performa, aksesibilitas, responsif; maintainable; **dokumen diperbarui** (README, CHANGELOG, ARCHITECTURE, SECURITY, DEPLOYMENT sesuai relevansi). Kode, komentar, README, CHANGELOG berbahasa Inggris.

---

## 16. Tech stack dan dependensi

Versi dari `package.json` aktual (2.12.0). Satu toolchain, **bun** (`packageManager: bun@1.5.0`); `engines`: bun `>=1.5.0`, node `>=22.23.4`. Paket `nata-sort` v2.12.0, ESM, `private: true`.

**Runtime**

| Paket                            | Versi    | Fungsi                                  |
| -------------------------------- | -------- | --------------------------------------- |
| react, react-dom                 | ^19.3.1  | UI                                      |
| react-router                     | ^8.5.3   | Routing                                 |
| @base-ui/react                   | 1.9.0    | Primitif UI (dialog, tabs, tooltip, dst.) |
| @tanstack/react-virtual          | ^3.14.28 | Virtual scroll (grid, filmstrip, changelog) |
| zustand                          | ^5.1.0   | Store (toast, simpan, proyek, PWA, MCP, dst.) |
| i18next, react-i18next, i18next-browser-languagedetector | ^27.2.10 / ^18.0.3 / ^8.3.1 | Dua bahasa (EN/ID) |
| exifreader                       | ^4.56.0  | EXIF gambar                             |
| geotiff                          | ^3.0.5   | Preview TIFF                            |
| lucide-react                     | ^1.82.0  | Ikon                                    |
| tailwind-merge, clsx, class-variance-authority | ^3.7.1 / ^2.1.1 / ^0.7.1 | Utilitas kelas |
| @fontsource-variable/inter       | ^5.3.0   | Font Inter Variable (self-hosted)       |
| lodash.debounce                  | ^4.0.8   | Debounce                                |

Mesin dekode bangunan sendiri (bukan paket npm): LibRaw 0.22.1, FFmpeg 9.1, hayro-jpeg2000 0.6.0, jxl-rs 0.8.0, GoPro VC-5.

**Build, kualitas, test (dev):** vite ^8.4.0 (rolldown), @vitejs/plugin-react ^6.3.0, tailwindcss + @tailwindcss/vite ^4.3.5, vite-plugin-pwa ^2.0.0, typescript ~7.0.2, `bun test` + `@happy-dom/global-registrator` ^21.0.4 (menggantikan Vitest dan jsdom), @types/bun, @playwright/test ~1.65.1, @testing-library/react ^16.3.3 · user-event ^14.6.13 · jest-dom ^8.0.0, oxlint ~1.95.0 (ESLint sudah dihapus, 2026-11-28), `bun fmt` (menggantikan Prettier), zod ^4.6.7. **Server MCP (dev):** @modelcontextprotocol/sdk ~1.32.2, ws ^8.23.1; paket `dist/mcp` hasil build membundel semuanya kecuali `ws`, yang dideklarasikan sebagai satu-satunya dependensi runtime, dan meminta Node >= 24 (`scripts/build-mcp.ts`).

**Server:** tidak ada dependensi npm di runtime; nginx berasal dari image `nginxinc/nginx-unprivileged:alpine`.

**`package.json`:** `trustedDependencies: exifreader`; `overrides`: `@babel/core@<7.29.6 → >=7.29.6 <8`, `vite@<8.0.16 → >=8.0.16`, `brace-expansion@>=5.0.0 <5.0.6 → >=5.0.6`, `glob@>=9.0.0 <14.0.2 → >=14.0.2 <15`, `minimatch@>=7.0.0 <11.0.10 → >=11.0.10 <12`, `cross-spawn@<7.1.0 → >=7.1.0 <8`.

**Vite:** plugin react, tailwindcss, VitePWA, rute dev `/mcp` (`design-system/lib/mcp-dev-route.ts`, menyajikan paket yang sama dengan produksi), `preloadPages` (modulepreload chunk WelcomePage/ProjectPage), `classicScript` untuk `theme-init.js`, `licenseFiles` (menyalin `LICENSE`, `NOTICE` dan menulis `THIRD-PARTY-LICENSES.md` dari `build.license`); chunk terpisah untuk react, router, i18n; alias `@ → src`; `optimizeDeps.include: ["geotiff"]`; dev server mengirim COOP `same-origin` dan COEP `require-corp`.

---

## 17. Metrik keberhasilan

Sengaja **tanpa telemetri**. Metrik berasal dari studi usability opt-in, benchmark, dan sinyal komunitas.

| KPI                                         | Target                                  |
| ------------------------------------------- | --------------------------------------- |
| Time-to-first-sort                          | ≤ 15 detik untuk pengguna yang kembali  |
| Kecepatan sortir                            | ≥ 20 file/menit                         |
| Penekanan tombol per sortir                 | 1                                       |
| Insiden timpa diam-diam                     | 0                                       |
| Insiden kehilangan data                     | 0                                       |
| Keberhasilan undo dalam jendela 20 entri    | 100%                                    |
| Tingkat decode RAW macet                    | ≈ 0                                     |
| Pemulihan DB korup                          | 100%                                    |
| Keberhasilan buka folder di browser didukung| 100%                                    |
| Kerentanan diketahui                        | 0                                       |
| Kesesuaian header/CSP                       | 100%                                    |
| Byte media pengguna keluar perangkat        | 0                                       |
| Penyelesaian tugas ("semua tersortir")      | ≥ 90% pada uji usability                |
| Kepuasan kualitatif                         | Positif; "cepat" dan "privat" jadi tema utama |
| Tingkat instal PWA                          | Cenderung naik                          |

> **Pertanyaan terbuka:** PRD menyebut metrik dikumpulkan "secara eksternal" tetapi belum mendefinisikan prosesnya.

---

## 18. Roadmap dan backlog

### 18.1 Prioritas MoSCoW

| Kelas      | Isi                                                                                                                                                                                    | Status      |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| **Must**   | Buka folder tanpa upload; scan level atas; urutan kronologis; preview raster/SVG; preview RAW + fallback; preview video; `1`–`9` + auto-advance; Copy/Cut; tulis anti-tabrakan; undo ≤ 20; kelola folder bernama tervalidasi; DB auto-save; reset DB korup; navigasi keyboard dengan penjaga mengetik; CSP dan header ketat | Semua shipped |
| **Should** | Panel metadata; metadata malas ter-cache; `U` + state semua tersortir; PWA; log ≤ 50 + statistik; layout responsif; tema; degradasi anggun metadata video; retry preview gambar            | Semua shipped |
| **Could**  | Redo (FR-C1); > 9 pintasan (FR-C2); filing massal (FR-C3 — **sudah shipped sebagai batch sort**); decode HEIC (FR-C4); rating/flag/tag (FR-C5 — rating, label, dan flag **sudah shipped** lewat katalog bersama 2.8.0; tag belum); scan rekursif opsional (FR-C6); ekspor/impor DB atau laporan sortir (FR-C7) | Sebagian    |
| **Won't**  | Cloud; editing; Firefox/Safari; pemrosesan server; DAM penuh                                                                                                                           | —           |

### 18.2 Indikasi urutan (tidak mengikat)

Semua item wajib mempertahankan "tanpa upload, tanpa telemetri, local-first".

- **Dekat:** redo; ekspor laporan sortir.
- **Menengah:** skema pintasan > 9 folder.
- **Nanti:** scan rekursif di balik toggle; tag ringan (flag, rating, dan label sudah ada).
- **Backlog:** jendela riwayat reversibel diperluas; aksesibilitas lanjutan (alur screen-reader, tema kontras tinggi); lokalisasi di luar Indonesia.

### 18.3 Usulan dari analisis ini (belum disetujui)

1. ~~Tambahkan konfirmasi sebelum menghapus folder tujuan~~ (selesai: dialog konfirmasi; penghapusan kini hanya membersihkan file NATA dan menyisakan folder bila ada isi lain, 2.8.0).
2. ~~Cadangkan DB lama sebelum di-reset karena korup/versi beda~~ (selesai 2.8.0: salinan `.nata-sort-db.unreadable-*.json`; DB versi lebih baru tidak ditimpa).
3. ~~Switch "Reduce motion" dan pemilih aksen~~ (selesai: Pengaturan > Tampilan); jalankan axe/Lighthouse pada Welcome dan Editor (belum).
4. Biarkan pengaturan Tema menyediakan opsi "sistem" dan mengikuti perubahan OS (ditolak untuk sekarang: suite hanya punya tema gelap/terang).
5. Pertimbangkan membatasi pembacaan file RAW (saat ini seluruh file dibaca ke memori).
6. Selaraskan dokumen `docs/*` dengan kode ([Bagian 21](#21-ketidakkonsistenan-dokumen-vs-kode)).

---

## 19. Riwayat versi

| Versi          | Tanggal                | Perubahan utama                                                                                                                                             |
| -------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.0.0          | Tidak tercatat di CHANGELOG | Buka folder, preview gambar, Copy/Cut ke folder, pintasan angka (disimpulkan)                                                                          |
| 1.1.0          | 2025-05                | Preview + metadata video (mediainfo.js); migrasi ke shadcn/Radix dan store status Zustand; perbaikan DB yang ter-reset saat project dimuat ulang           |
| **2.0.0**      | 2026-06-14             | **Breaking:** skema DB `2.0` (DB lama direset). Tambah: urutan kronologis, undo, `U`, state semua tersortir, PWA/offline, metadata malas, retry gambar, tabrakan nama, header keamanan + CSP, Docker, ErrorBoundary. Ubah: pemetaan berdasarkan nama file, log operasi serializable, preview RAW dari JPEG tertanam terbesar. Perbaiki: desinkronisasi setelah cut+reload, handle basi, retry RAW tak berhingga, pintasan saat mengetik, foto pertama tak bisa disortir di mobile, race toast, nama folder duplikat/invalid |
| 2.0.1          | 2026-06-14             | Penguatan RAW: perbaikan hang worker libraw ("n is not a function"), potongan ARW terpotong, tambal worker, timeout 20 s + terminate, fallback `thumbnailData()`, preview JPEG ter-bounded, libraw-wasm ^1.4.0 |
| **2.1.0**      | 2026-07-14             | Keamanan (audit bersih, ExifReader ^4.41.0, pengerasan jalur load DB, nama folder lebih ketat, `security.txt`, `firebase.json`), deployment (nginx diganti Express + helmet di `node:22-alpine`, compose dikeraskan; kemudian digantikan lagi oleh nginx tanpa-hak-istimewa dengan konfigurasi di `Dockerfile` dan `server/` dihapus), kualitas kode (enam prinsip, `mutateDatabase()`, `megapixelsFrom()`, Prettier), fitur (filmstrip/grid, zoom+loupe, multi-select + batch sort, dialog pintasan `?`, set `docs/` lengkap) |
| 2.2.0          | 2026-07-15             | Grid lazy-render dengan append-on-scroll + loader; pintasan grid `Ctrl/Cmd+A`, `Shift+klik`, `Esc`; filmstrip dan grid di dalam `ScrollArea`                  |
| 2.3.0          | 2026-07-19             | Ganti nama dari Photo Sorter ke Nata Photo (file state `nata-photo-db.json`, `photo-sorter-db.json` tetap dibaca); i18n Inggris + Indonesia (i18next, pengalih bahasa); pintasan folder yang bisa diganti (juga untuk folder ke-10+); tooltip pada kontrol ikon; lapisan `pages/` |
| **2.7.0**      | 2026-10-24             | **Redesign "Calm Light"**: token netral + aksen teal NATA, Inter Variable, shell 3 panel + status bar, toast, sheet di mobile, mark/ikon baru, `check:contrast`, dialog keluar halaman in-app, `tw-animate-css` dihapus. Rename ke **NATA / `nata-sort`** (paket, server, Docker, tag log; kunci tema → `nata-sort-theme`). File state kini `.nata-sort-db.json` (sebelumnya `nata-photo-db.json`; `nata-photo-db.json` dan `photo-sorter-db.json` lama dibaca otomatis lalu disimpan ulang). Arsitektur berbasis fitur + route discovery menggantikan FSD, primitive UI in-house tanpa Radix, i18n untuk Help/route, perbaikan layout mobile, suite tes |
| **2.8.0**      | 2026-11-29             | **Rilis suite:** katalog bersama `.creative-suite.json` (rating, label, flag, koleksi folder), `FilterBar`, server MCP + jembatan WebSocket (Pengaturan > MCP), dialog Suite workflow, URL proyek `/project/<id>`, grid/filmstrip divirtualisasi, pintasan folder bisa diganti, Base UI + panduan `design-system/`, oxlint menggantikan ESLint, TypeScript 7; backup DB tak terbaca, hapus folder hanya membersihkan file NATA |
| 2.8.1          | 2026-12-04             | Package manager pnpm → **bun 1.4.5+** (`bun.lock`, `overrides` dan `trustedDependencies` di `package.json`, Docker build bun-only); chunk react/router/i18n terpisah (entry 646 → 269 kB); perbaikan `docker build`; pin `cross-spawn` |
| 2.8.2          | 2026-12-13             | String UI pindah ke `locales/{en,id}.json` di samping kode (`src/shared/i18n` dihapus; `src/app/i18n` mendaftarkan semuanya); bulan pada tanggal mengikuti bahasa UI; perbaikan tombol Undo/Belum disortir dan chip filter di sentuh; pin `minimatch` (`bun audit` bersih) |
| 2.8.3          | 2026-12-13             | Lisensi Apache 2.0 (`LICENSE`, `NOTICE`, `THIRD-PARTY-LICENSES.md` dari build) dan `CONTRIBUTING.md`; Settings > MCP menampilkan format config agent lain (VS Code, Codex CLI) dalam expansion; teks MCP universal "AI agent" |
| **2.9.0**      | 2026-12-14             | Settings > MCP per format config (bagian pertama terbuka); Tentang seperti RONA (tombol Suite workflow dan Install NATA); dialog Alur kerja suite menautkan NATA/RONA, KALA "Coming soon"; `robots.txt` memblokir mesin pencari |
| **2.10.0**     | 2026-12-14             | Ganti nama project di daftar terbaru (nama tampilan, folder tetap); tautan GitHub di Welcome dan Tentang; tombol Bantuan "Keyboard shortcuts"; Pengaturan selalu dibuka di Tentang (perbaikan: tidak lagi tetap di Pintasan setelah Bantuan); tata letak HP tanpa Pintasan dan MCP |
| **2.11.0**     | 2026-12-20             | **Mesin headless dan toolchain bun saja:** `src/core` (TypeScript murni tanpa React/DOM/i18n; satu folder datar per mesin `{ports,project,catalog,collections,db,files,folders,recent,media,session}` dengan `constants/types/helpers/services/stores` dan pintu `@/core/<mesin>`) menampung DB proyek, katalog bersama, file-ops, proyek terbaru, metadata, dan sesi sortir (`createSession`, disusun dari 19 service); `src/app` jadi adaptor (`useSessionFacade`, `SessionLayout`, port browser di `app/platform`); `useFileSystem` (1.970 baris) dihapus. Fitur dipecah jadi modul (`features/{welcome,project,editor,viewer,gallery,catalog,folders,inspector,mcp-bridge,shortcuts-help,settings,suite-workflow,media}`) dengan `check:structure` dan aturan oxlint `nata/structure`. Halaman `/` (sambutan) dan `/project/:projectId?`. Server MCP tanpa tab memakai kode mesin yang sama lewat `FolderPort` Node. `bun test` (happy-dom) menggantikan Vitest/jsdom, `bun check` menggantikan `tsc`, `bun fmt` menggantikan Prettier; cakupan 100% di 8 area, 1.475 tes + 90 spec Playwright pada proses lengkap terakhir. **UI dan alur:** warna folder dan label kustom (pemilih warna; chip "Custom" di filter; label hex lewat MCP), filter per folder, tombol Filter di top bar (titik + Reset di menu) dan menu proyek (ganti nama, ganti proyek, tutup), hitungan "N dari M" di bawah foto dihapus, log operasi per baris dengan "ke <folder>", legenda pintasan diringkas dan bisa disembunyikan, pintasan `Ctrl/Cmd+,`; ponsel: tanda katalog melayang di atas foto, dock folder tak-modal, `OneTapSort`, Prev/Next hanya di single view, sheet ditutup dengan menarik ke bawah, banner pembaruan tanpa "Nanti"; grid dan filmstrip lebih besar dan seragam. **Performa:** jendela persiapan foto searah langkah, pelepasan memori di luar jendela, worker preview RAW dengan orientasi EXIF, dekode penuh libraw hanya saat dibutuhkan (langkah RAW 304 → 50 ms di desktop, 1.385 → 650 ms di ponsel; `PERFORMANCE_REPORT_2026-12.md`). **Lainnya:** skema katalog `schemaVersion` 2; tangkapan layar instal PWA; MCP "AI agent" (`AgentBridge`, `McpTab`, `mcp/tools/register.ts`); perkakas SonarQube lokal; pembersihan ekspor tak terpakai (knip, sekali jalan) dan elemen semantik (`output`, `fieldset`, `section`). Perbaikan: pesan gagal simpan warna folder; paket MCP kini mendeklarasikan `ws` |
| **2.11.1**     | 2026-12-20             | Toolchain: bun 1.5.0 dan TypeScript 7.1 (`package.json`, build stage `Dockerfile`); tanpa perubahan perilaku app. |
| **2.12.0**     | 2026-12-24             | Engine dekoder milik NATA (RAW, JPEG 2000, JPEG XL, GoPro RAW, video format bebas); preview HEIC dan TIFF; pemutar untuk video yang tidak dibuka browser; thumbnail dan detail video; format tambahan; pemberitahuan berkas yang tidak ditampilkan. |

Sumber riwayat rilis adalah `../CHANGELOG.md`; tabel ini meringkasnya (CHANGELOG tidak memuat 2.4 sampai 2.6). Skema DB tetap `"2.0"` sepanjang 2.0 → 2.11 (skema katalog bersama `.creative-suite.json` naik ke `schemaVersion` 2). Tag git `v2.8.1`/`v2.8.2`/`v2.8.3`/`v2.9.0`/`v2.10.0` belum ada di `.git/refs/tags` (tag terakhir: `v2.8.0`).

---

## 20. Risiko, keterbatasan, dan known issues

| #   | Item                                                                                                                                                    | Dampak / mitigasi saat ini                                                              | Tingkat   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | --------- |
| R1  | **Menghapus folder tujuan** (dengan dialog konfirmasi, tidak bisa di-undo) menghapus salinan NATA di dalamnya (mode Copy); file hasil Cut dikembalikan ke akar; isi lain membuat folder tetap ada _(sebelum 2.8.0: `removeEntry(recursive:true)` menghapus semuanya)_ | Salinan Copy hilang dari disk (aslinya tetap di akar); tetap bertentangan dengan "aksi destruktif harus bisa di-undo" | Sedang |
| R2  | DB korup / versi lebih lama diganti DB baru — sejak 2.8.0 file lama disalin ke `.nata-sort-db.unreadable-*.json`; DB versi lebih baru tidak ditimpa _(sebelumnya ditimpa tanpa backup)_ | Progres tetap dapat dipulihkan manual dari salinan                                       | Rendah    |
| R3  | Undo hanya untuk sesi berjalan (20 entri, memori)                                                                                                       | Setelah reload sortir lama tak bisa dibalik                                              | Sedang    |
| R4  | Sortir ulang foto yang sudah tersortir meninggalkan salinan lama                                                                                        | Duplikat di folder sebelumnya                                                            | Rendah    |
| R5  | Hanya Chromium; butuh secure context                                                                                                                    | Firefox/Safari tak bisa memakai app                                                      | Diterima  |
| R6  | File di luar batas dekoder atau rusak tidak punya preview                                                                                              | Tetap bisa disortir                                                                      | Diterima  |
| R7  | Video atau HEIC dengan codec berpaten tidak tampil bila perangkat tidak punya dekodernya; video besar yang didekode perangkat lunak bisa lambat           | Nama codec ditampilkan; berkas tetap bisa disortir; pemutar melewati gambar              | Diterima  |
| R9  | Dekode RAW membaca **seluruh file** via `arrayBuffer()`; jalur JPEG tertanam tanpa batas byte                                                           | RAW sangat besar dapat memakai banyak memori                                             | Sedang    |
| R10 | Tidak ada batas ukuran file / jumlah item saat scan; setiap file di-`getFile()`                                                                         | Folder sangat besar bisa lambat                                                          | Rendah    |
| R11 | `.ts` dianggap video                                                                                                                                    | File TypeScript di folder ikut terdaftar                                                 | Rendah    |
| R12 | Pintasan sortir/navigasi tidak aktif di grid view (hanya `Ctrl/Cmd+A`, `Esc`, dan pintasan katalog)                                                     | Bisa membingungkan                                                                       | Rendah    |
| R13 | Nomor pintasan otomatis tak diatur ulang setelah folder dihapus; folder ke-10+ tanpa pintasan otomatis (bisa diatur manual)                             | Celah penomoran                                                                          | Rendah    |
| R14 | `style-src 'unsafe-inline'`                                                                                                                             | Risiko diterima (Tailwind/gaya runtime)                                                  | Diterima  |
| R15 | Audit axe/Lighthouse belum tercatat setelah redesign _(switch "Reduce motion" di app sudah ada, OBSOLETE sebagai celah)_                                | Celah aksesibilitas kecil                                                                | Rendah    |
| R16 | OBSOLETE (2026-12-13): tema hanya gelap/terang by design; tidak ada opsi "system"                                                                         | —                                                                                        | —         |
| R17 | OBSOLETE: tanggal kini mengikuti bahasa UI (2.8.2)                                                                                                      | —                                                                                        | —         |
| R18 | `security.txt` kedaluwarsa 2027-01-01                                                                                                                   | Perlu diperbarui berkala                                                                 | Rendah    |
| R19 | Folder DB tidak menyimpan handle; setelah reload pengguna harus membuka folder lagi                                                                     | Perilaku normal API; penjaga keluar halaman membantu                                     | Info      |
| R20 | Kegagalan tulis metadata ke DB diam-diam                                                                                                                | Cache bisa tak tersimpan tanpa peringatan                                                | Rendah    |
| R21 | OBSOLETE: warna folder kini 7 token `--folder-1`…`--folder-7` atau hex kustom (`bg-folder-8` warisan, tak ditawarkan); kelas lama dipetakan saat baca tanpa mengubah skema `"2.0"`                                  | —                                                                                        | —         |

---

## 21. Ketidakkonsistenan dokumen vs kode

| #   | Topik                      | Klaim di dokumen                                                                                                              | Kenyataan di kode                                                                                                  | Rekomendasi                                                             |
| --- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| 1   | Versi                      | PRD/SPEC/PRINCIPLES/ARCHITECTURE/TDD: v2.0.1, 2026-07-14                                                                      | `package.json` 2.10.0; CHANGELOG sampai 2.10.0 (2026-12-14) plus `[Unreleased]` _(snapshot lama: 2.2.0)_. Label versi di docs lain bervariasi (2.0.1 atau 2.8.3) | Naikkan versi dan sinkronkan isi                                        |
| 2   | Routing                    | "Tanpa router, single view"; `main.tsx` menormalkan path ke `/`                                                               | react-router 8, route discovery (`/` dan `/project/:projectId?`), halaman 404; `/help` sudah dihapus                                                             | Selesai 2026-12-13: klaim "no router" dikoreksi di PRD/SPEC/PRINCIPLES/ARCHITECTURE           |
| 3   | Struktur sumber            | Path datar lama: `src/services/*`, `src/config/fileFormats.ts`, `src/stores/statusStore.ts`, `src/lib/safeName.ts`, `src/components/*` | `core/ app/ features/<modul>/ shared/` (`features/sorter` sudah tidak ada; dipecah jadi modul `welcome`, `project`, `editor`, `viewer`, `gallery`, `catalog`, `folders`, `inspector`, dst.; logika dipindah ke `core/`), nama berakhiran jenis (`project-db.store.ts`, `file-formats.constants.ts`, `folder-name.helpers.ts`, `*.service.ts`) | Peta file di bagian 11 dan 23 mengikuti layout mesin headless; registri format kini di `src/core/media/constants/file-formats.constants.ts` (bukan lagi `features/media`). Dokumen lain dapat masih memuat path lama `features/sorter/{services,utils,hooks}`, `features/media/{config,services}`, dan `useFileSystem.ts` (dihapus), begitu pula aturan proyek di `.claude/CLAUDE.md` (DB writes dan Formats menunjuk path lama) | Sinkronkan ke `src/core/...` |
| 4   | UI library                 | PRD/SPEC/PRINCIPLES/CHANGELOG: shadcn/Radix; TDD mencantumkan `radix-ui`, `shadcn`, `lodash.isempty`                           | Tidak ada paket `radix-ui`/`shadcn`/`lodash.isempty` di `package.json`; primitif in-house di atas Base UI (`@base-ui/react`)     | Selesai 2026-12-13: docs dikoreksi ke Base UI                          |
| 5   | i18n                       | Versi lama dokumen ini: "folder i18n tidak ada, string inline Indonesia"                                                      | OBSOLETE (2026-12-13): `src/shared/i18n` dihapus; string di `locales/{en,id}.json` per folder, didaftarkan `src/app/i18n`, opsi di `src/app/config/i18n.config.ts`; bahasa dipilih di Pengaturan > Tampilan | Selesai: dokumen disinkronkan                   |
| 6   | Pengujian                  | TDD §14: belum ada suite unit; E2E "masa depan"                                                                               | `bun test` (1.475 tes pada proses lengkap terakhir, cakupan baris 100% di 8 area), Playwright (90 spec), `check:architecture`, `check:structure`, `check:tokens`, `check:coverage` | Selesai 2026-12-13: TDD §14 diperbarui; angka tes terbaru ada di bagian 15 |
| 7   | Batch / filmstrip / grid / zoom / dialog pintasan | PRD: bulk filing = Could; PRD/SPEC tidak menyebut filmstrip, grid, loupe, `?`, shortcut grid                       | Semua sudah shipped (2.1.0/2.2.0)                                                                                  | Tambahkan ke PRD/SPEC; SPEC undo harus menyebut batch = 1 entri         |
| 8   | Toolchain                  | Docs lama: Node 22+, pnpm 9 (OBSOLETE; sempat `node:24-alpine` + pnpm `12.8.1`)                                                                          | `engines`: node `>=22.23.4`, bun `>=1.5.0`; Docker build bun-only                                                                     | OBSOLETE: pindah ke bun `>=1.4.5` (2026-12-03, dirilis di v2.8.1)          |
| 9   | Versi dependensi           | TDD: React ^19.2.5, Vite ^8.1.4, Tailwind ^4.2.4, exifreader ^4.41.0, libraw-wasm ^1.4.0, mediainfo.js ^0.3.7                  | React ^19.3.1, Vite ^8.4.0, Tailwind ^4.3.5, exifreader ^4.56.0, libraw-wasm ^1.6.0, mediainfo.js ^0.3.9, TypeScript ~7.0.2 | Perbarui                                                                |
| 10  | Lokasi `overrides`    | Docs: di `package.json`                                                                                                       | Di `pnpm-workspace.yaml`                                                                                           | OBSOLETE: kini memang di `package.json` (bun, 2026-12-03)                   |
| 11  | Nama file DB               | UI-Design: `.nata-sort-db.json` (titik di depan, sudah dikoreksi); CHANGELOG 2.0.0/PRD v2.0.0 menyebut nama baru padahal dulu `photo-sorter-db.json` | Kode: `.nata-sort-db.json` (OBSOLETE: sudah selaras)                                                                                          | Koreksi typo; tandai catatan historis                                   |
| 12  | Field `moved`              | SPEC FR-SORT-2 dan PRINCIPLES masih menjelaskan `PhotoFile.moved`                                                              | CHANGELOG 2.1.0: field write-only itu dihapus                                                                      | Selesai 2026-12-13: dihapus dari SPEC/PRINCIPLES                        |
| 13  | Dekode RAW                 | README: "dekode libraw-wasm resolusi penuh"                                                                                   | Setengah ukuran (`halfSize`), AHD, sRGB                                                                            | Koreksi README                                                          |
| 14  | Shortcut di README         | Tabel README tidak memuat `Ctrl/Cmd+A`, `Esc`, `Shift+klik`                                                                   | Ketiganya ada di kode dan CHANGELOG 2.2.0                                                                          | Tambahkan; jelaskan bahwa `1`–`9`/panah hanya single view               |
| 15  | Lokasi penanganan shortcut | SPEC: `ContentViewer.tsx`; PRINCIPLES: "app shell"                                                                            | `ContentViewer` (sortir/navigasi, single view), `EditorView` (grid: `Ctrl/Cmd+A`, `Esc`; pintasan katalog)          | Samakan                                                                 |
| 16  | Docker lama                | CHANGELOG 2.0.0: Docker multi-stage + nginx                                                                                   | nginx diganti Express + helmet di 2.1.0, lalu nginx kembali (konfigurasi di `Dockerfile`, `server/` dihapus)                                                                          | Biarkan sebagai sejarah, beri catatan                                   |
| 17  | Firebase                   | PRD NFR-D hanya menyebut Docker                                                                                               | `firebase.json` ada (site `nata-sort`; `.firebaserc` proyek `frama-web-21`) — sisa nama proyek lama            | Tambahkan ke PRD; pastikan nama site/proyek memang dimaksudkan          |
| 18  | URL repo                   | `security.txt`/README: `frama21/nata-sort`                                                                                 | Folder lokal `nata-sort`, brand NATA (OBSOLETE: sudah selaras)                                                                              | Sesuaikan bila remote sudah berubah                                     |
| 19  | Nama fungsi                | `isSupportedImage`                                                                                                            | Juga meloloskan video                                                                                              | Pertimbangkan rename (`isSupportedMedia`)                               |
| 20  | Ukuran server              | DEPLOYMENT: "~180 baris"                                                                                                      | OBSOLETE: `server/` sudah dihapus                                                                                       | Minor                                                                   |
| 21  | PRD internal               | G6 "tanpa instalasi" vs PWA yang dapat dipasang; exifreader "4.39.0" vs pin ^4.41.0                                            | Instal PWA bersifat opsional; versi terpasang jauh lebih baru                                                      | Perjelas redaksi                                                        |
| 22  | DESIGN.md vs UI-Design.md  | `DESIGN.md` adalah dokumen desain perangkat lunak/ADR                                                                         | Desain visual ada di `UI-Design.md`                                                                                | Tambahkan indeks `docs/`                                                |
| 23  | `PRODUCT_KNOWLEDGE.md` | Tersimpan di akar repo                                                                                                         | Kini di `docs/PRODUCT_KNOWLEDGE.md`; tautan relatif di dalamnya mengikuti folder `docs/` (`../README.md`, `../src/...`)                                  | Selesai                                                                 |

> Catatan lama "working tree mid-rename" (snapshot 2026-10-24): OBSOLETE; snapshot ini diambil dari branch `develop`, HEAD `0eb8133`, versi 2.10.0 (2026-12-20).

---

## 22. FAQ dan pertanyaan terbuka

### 22.1 FAQ (untuk support)

**Apakah foto saya diunggah?** Tidak. Semua diproses di browser. CSP mengunci koneksi keluar, dan server hanya menyajikan file aplikasi.

**Browser apa yang didukung?** Chrome, Edge, Opera versi terbaru. Firefox dan Safari tidak punya File System Access API.

**Di mana progres saya disimpan?** Di `.nata-sort-db.json` di dalam folder yang Anda buka. Hapus file itu untuk memulai dari awal.

**Saya memperbarui dan progres hilang?** Tidak perlu apa-apa: file lama (`nata-sort-db.json`, `nata-photo-db.json`, `photo-sorter-db.json`) dibaca otomatis dan disimpan ulang sebagai `.nata-sort-db.json`.

**Apakah file asli bisa tertimpa?** Tidak. Bila nama sama, ditambah `_1`, `_2`, …. Default adalah Copy.

**Bagaimana membatalkan sortir?** `Ctrl/Cmd+Z` (hingga 20 langkah, selama sesi belum di-reload).

**Mengapa tombol angka tidak bekerja?** Pastikan Anda di tampilan tunggal (bukan grid), fokus tidak di kolom input atau dialog, dan folder dengan tombol itu ada. Di grid, pilih foto lalu pakai menu "Salin/Pindahkan ke folder". Folder ke-10 dan seterusnya tidak punya pintasan otomatis (bisa diatur manual).

**Mengapa foto HEIC, TIFF, JPEG 2000, atau JPEG XL tidak tampil?** File-nya melebihi batas (1 GB, 200 megapiksel, 30 detik) rusak, atau memakai tata letak yang tidak didukung; file tetap bisa disortir.

**Mengapa preview RAW lama atau buram?** Aplikasi mengambil JPEG tertanam terbesar dan menampilkannya lebih dulu; bila kecil (< 800 px) dan foto bertahan di layar sebentar, atau saat kamu men-zoom melewati 1×, dicoba dekode LibRaw (hanya file ≤ 80 MB, maks 20 detik). Bila gagal, preview kecil tetap dipakai dan tombol coba lagi tersedia.

**Apa yang terjadi bila saya menghapus folder tujuan?** Setelah konfirmasi, salinan yang dibuat NATA dihapus, file hasil Cut dikembalikan ke folder akar, dan folder dihapus bila kosong; bila ada file lain di dalamnya folder tetap ada. Tidak bisa dibatalkan.

**Mengapa filter tidak hilang setelah saya membuka lagi proyek?** Filter disimpan per proyek di perangkat ini; tekan Reset di menu Filter.

**Bisakah saya memakainya offline?** Ya, setelah dimuat sekali sebagai PWA. Pemrosesan file selalu lokal.

**Apakah ada versi bahasa Inggris?** Ya. Pilih bahasa (EN/ID) di Pengaturan > Tampilan; pilihanmu diingat. Default Inggris.

**Mengapa video tidak bisa diputar atau detailnya kosong?** File-nya rusak, atau codec-nya berpaten (mis. H.264, HEVC, AAC) dan perangkat tidak punya dekodernya; NATA tidak membawa dekoder untuk itu. File tetap bisa disortir.

### 22.2 Pertanyaan terbuka untuk Product Owner

1. Apakah penghapusan folder tujuan (kini hanya membersihkan file NATA, dengan konfirmasi) perlu diganti perilaku "lepas dari daftar"? (R1)
2. Bagaimana semantik undo batch relatif terhadap batas 20 entri bila batch sangat besar?
3. Apakah ada skema untuk > 9 tujuan (mis. `Shift+angka`, palet perintah)?
4. Apakah redo, scan rekursif, atau tagging benar-benar diinginkan, atau tetap non-goal?
5. Bagaimana metrik dikumpulkan tanpa telemetri (siapa, kapan, dengan protokol apa)?
6. Apakah ada bahasa tambahan di luar EN/ID? (Format tanggal sudah mengikuti bahasa UI sejak 2.8.2.)
8. Apakah dukungan mobile akan ditingkatkan dari "sekunder", mengingat ketergantungan pada API browser?
9. Apakah nama proyek/site Firebase serta URL repo perlu disesuaikan dengan brand NATA?
10. Apakah pintasan sortir perlu bekerja juga di grid view?

---

## 23. Glosarium dan peta sumber

### 23.1 Glosarium

| Istilah                     | Arti                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------- |
| Folder akar / opened folder | Satu direktori yang dipilih pengguna (`FileSystemDirectoryHandle`)                                      |
| Foto / file / item          | Berkas gambar atau video level atas yang didukung. UI menyebut "foto"; tipe internal `PhotoFile`        |
| Folder tujuan / sort folder | Sub-folder di folder akar dengan warna dan pintasan 1–9 opsional (`SortFolder`)                         |
| Pintasan                    | Angka 1–9 yang terikat pada satu folder                                                                 |
| Copy / Cut                  | Mode salin (default) / pindah                                                                           |
| Kunci (key)                 | Nama file stabil untuk pemetaan ter-persist                                                             |
| Sorted mapping              | `{ fileName → folderId }`                                                                               |
| Operasi                     | Catatan `SortOperation` tanpa handle                                                                    |
| Undo stack                  | Tumpukan di memori, maks 20 entri                                                                       |
| Project database            | `.nata-sort-db.json`, skema 2.0                                                                          |
| `createdName`               | Nama file yang benar-benar ditulis (dipakai undo)                                                       |
| Previewable                 | Browser dapat merender langsung                                                                         |
| Embedded preview            | JPEG yang disimpan kamera di dalam file RAW                                                             |
| SOI                         | Penanda awal JPEG `FF D8 FF`                                                                            |
| `writeChain` / `enqueue`    | Antrean promise penulis tunggal untuk DB                                                                |
| `sanitizeState` / `safeRecord` | Pembersih state DB dan pembuat objek null-prototype                                                  |
| Cross-origin isolation      | COOP + COEP + CORP                                                                                      |
| File System Access API      | API Chromium di balik `showDirectoryPicker`                                                             |
| PWA                         | Progressive Web App                                                                                     |
| Layout berbasis fitur       | Layer `app → features → shared`, impor satu arah lewat `index.ts` (istilah lama: FSD)                   |
| Mesin (`src/core`)          | TypeScript murni tanpa React/DOM/i18n; satu-satunya pemilik logika proyek dan sesi; dimasuki hanya lewat pintu `@/core/{ports,project,catalog,collections,db,files,folders,recent,media,session}` |
| Port                        | Kontrak platform yang diisi adaptor (`FolderPort`, `KeyValuePort`, `RecordStorePort`, `DecoderPort`); di tab diisi `src/app/platform/*`, di server MCP tanpa tab oleh `mcp/node-folder.ts` |
| Notice                      | Pesan mesin berupa kode (bukan teks) yang diterjemahkan adaptor menjadi toast                          |
| Katalog bersama             | `.creative-suite.json`: rating, label, flag, koleksi folder yang dibagi NATA, RONA, KALA                |
| MCP                         | Model Context Protocol: server `mcp/` yang membiarkan agen AI mengendalikan tab NATA lewat WebSocket loopback |
| Loupe                       | Kaca pembesar bundar yang mengikuti kursor di desktop                                                   |
| Filmstrip                   | Strip thumbnail horizontal di bawah viewer                                                              |
| Jendela persiapan           | Foto di sekitar foto saat ini (searah langkah, ±3) yang gambar, metadata, dan RAW-nya disiapkan lebih dulu; di luarnya memori dilepas |
| Katalog: tanda              | Rating 0–5, label warna (5 preset atau hex kustom), flag pick/reject; tersimpan di katalog bersama       |

### 23.2 Peta sumber di repositori

| Topik                                   | Lokasi                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------- |
| Identitas dan konfigurasi app           | `src/shared/lib/app-config.ts`, `package.json`                                              |
| Rute dan layout                         | `src/app/routes/*`, `src/app/layouts/*`, `src/features/*/routes.ts`                          |
| Sesi sortir (state, scan, undo, aksi, event) | `src/core/session/services/session.service.ts` (`createSession`), pintu `src/core/session/index.ts`; pengikat React `src/app/binding/useSessionFacade.ts`, `src/app/routes/{SessionLayout,session-context,with-session}.tsx` |
| Port dan adaptor platform               | `src/core/ports/*` (kontrak), `src/app/platform/*` (port browser), `src/app/session/{install,notices}.ts`, `mcp/node-folder.ts` (port Node) |
| Zoom/pan, loupe, swipe                  | `src/features/viewer/hooks/useZoomPan.ts`, `src/features/viewer/components/ContentViewer/hooks/` |
| Halaman dan komponen sortir             | `src/features/project/pages/ProjectPage.tsx`, `src/features/{editor,viewer,gallery,catalog,folders,inspector}/components/*`              |
| DB proyek                               | `src/core/db/stores/{project-db,db-session}.store.ts` (baca/tulis, antrean), `src/core/db/helpers/project-db.helpers.ts` (pembaca DB RONA/KALA) |
| Operasi file / validasi nama dan pintasan folder | `src/core/files/services/file-ops.service.ts`, `src/core/folders/helpers/{folder-name,shortcut}.helpers.ts` |
| Format, metadata, dekoder RAW           | `src/core/media/helpers/file-formats.helpers.ts`, `src/core/media/services/metadata.service.ts`, `src/app/platform/raw-decoder.ts`; pemformat tampilan `src/features/media/helpers/metadata-format.helpers.ts` |
| Dialog Pengaturan (Tentang, Tampilan, Pintasan, MCP, Changelog) | `src/features/settings/components/{SettingsDialog,SettingsPanel,HelpControl,AboutTab,AppearanceTab,McpTab}.tsx`, `src/features/suite-workflow/components/SuiteWorkflowDialog.tsx` |
| Katalog bersama dan koleksi folder      | `src/core/catalog/services/catalog.service.ts`, `src/core/catalog/`, `src/core/collections/stores/collections.store.ts`, `src/core/project/services/audit.service.ts`, `src/shared/lib/catalog-marks.ts` |
| Server MCP dan jembatan tab             | `mcp/` (`server.ts`, `bridge.ts`, `tools/{register,read,sort,schemas,context}.ts`, `disk.ts`, `node-folder.ts`), `src/features/mcp-bridge/`, `scripts/build-mcp.ts` |
| String UI (i18n)                        | `locales/{en,id}.json` per folder, `src/app/i18n/index.ts`, `src/app/config/i18n.config.ts` |
| Toast                                   | `src/shared/stores/status.store.ts`                                                         |
| Tema dan token                          | `src/shared/components/theme-provider.tsx`, `src/app/styles/{tokens,globals}.css`, `src/app/theme-init.ts`, `scripts/check-contrast.ts` |
| Mark dan ikon                           | `src/shared/components/brand/NataMark.tsx`, `public/{favicon.svg,icon.png,pwa-192x192.png,pwa-512x512.png,pwa-maskable-512x512.png}`, kit `brand/` (di folder ini) |
| Spesifikasi desain visual               | [`UI-Design.md`](UI-Design.md)                                                               |
| Server statis dan header                | `Dockerfile` (konfigurasi nginx), `firebase.json`                                           |
| Build dan PWA                           | `vite.config.ts`                                                                            |
| Container dan SonarQube lokal           | `Dockerfile`, `docker-compose.yml` (profil `development`), `sonarqube/`                     |
| Performa (RAW, jendela persiapan)       | `docs/PERFORMANCE_REPORT_2026-12.md`, `docs/perf-2026-12/`, `scripts/bench/`                |
| Penegak arsitektur, struktur, lint, dan cakupan | `scripts/check-architecture.ts`, `scripts/check-structure.ts` (+ `structure-{core,feature,rules}.ts`), `scripts/source-scan.ts`, `scripts/check-tokens.ts`, `scripts/check-coverage.ts` (+ `coverage-baseline.json`), `.oxlintrc.json`, `oxlint/{plugin,structure}.ts`, `tsconfig.{app,core,node,mcp}.json` |
| Tes                                     | `src/**/tests/{unit-test,integration-test,e2e-test}/`, `mcp/tests/`, `bunfig.toml`, `playwright.config.ts`, `src/test/` |
| Dokumen                                 | [`../README.md`](../README.md), [`../CHANGELOG.md`](../CHANGELOG.md), [`../CONTRIBUTING.md`](../CONTRIBUTING.md); di folder ini: [`PRD.md`](PRD.md) (produk), [`SPEC.md`](SPEC.md) (spesifikasi), [`PRINCIPLES.md`](PRINCIPLES.md) (prinsip), [`ARCHITECTURE.md`](ARCHITECTURE.md), [`DESIGN.md`](DESIGN.md) (desain perangkat lunak/ADR), [`UI-Design.md`](UI-Design.md) (desain visual), [`SECURITY.md`](SECURITY.md), [`DEPLOYMENT.md`](DEPLOYMENT.md), [`TDD.md`](TDD.md) |
| Peta kode otomatis                      | `graphify-out/GRAPH_REPORT.md` (angka node/edge berubah tiap `graphify update`; angka 2026-12-13 sudah usang) |

---

_Akhir dokumen. Perbarui berkas ini setiap kali ada perubahan perilaku produk, batas/konstanta, format, atau deployment — dan perbarui [Bagian 21](#21-ketidakkonsistenan-dokumen-vs-kode) saat ketidakkonsistenan diselesaikan._
