# NATA — Product Knowledge

> Dokumen acuan tunggal tentang produk **NATA** (paket `nata-sort`): apa itu, untuk siapa, bagaimana cara kerjanya, apa yang sudah dan belum ada, serta bagaimana dibangun, diamankan, dan dijalankan.

|                    |                                                                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| **Versi produk**   | 2.10.0 (rilis 2026-12-14); perubahan sesudahnya ada di `[Unreleased]` pada `CHANGELOG.md` (lihat [Bagian 19](#19-riwayat-versi)) |
| **Snapshot kode**  | Branch `develop`, 2026-12-17, HEAD `ac4324b`, `package.json` 2.10.0                                                            |
| **Sumber utama**   | Kode di `src/` (`core/`, `app/`, `features/`, `shared/`), `package.json`, `bunfig.toml`, `vite.config.ts`, `Dockerfile`, `docker-compose.yml`, `firebase.json`, `mcp/`, `scripts/` |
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
- Urutan kronologis dari metadata (EXIF / mediainfo), bukan nama file.
- Preview RAW dari 10 vendor kamera langsung di browser (JPEG tertanam + fallback `libraw-wasm`).
- Aman untuk data: default Copy, tidak pernah menimpa file, undo, progres tersimpan otomatis.

---

## 2. Visi, misi, dan positioning

**Visi** _(PRD)_: Memberi siapa pun yang punya pustaka media lokal besar cara yang cepat, privat, dan menyenangkan untuk memilah ribuan file — secepat menekan tombol angka — tanpa menyerahkan foto ke layanan cloud.

**Enam pilar produk**

| #   | Pilar                         | Arti praktis                                                                          |
| --- | ----------------------------- | ------------------------------------------------------------------------------------- |
| 1   | Local-first dan privat        | File dibaca/ditulis langsung di disk pengguna lewat File System Access API            |
| 2   | Cepat dengan keyboard         | `1`–`9` memilah dan maju otomatis; navigasi `←` `→` `Space`; `U` ke file belum disortir |
| 3   | Fasih berbagai format         | Raster, SVG, ICO, RAW (10 vendor), dan video                                          |
| 4   | Tangguh dan dapat dipulihkan  | Undo, nama file anti-tabrakan, DB auto-save, reset aman bila DB rusak                 |
| 5   | Dapat dipasang dan offline    | PWA; WASM `libraw` ikut di-precache                                                   |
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
- Penulisan DB hanya lewat service project-db (`enqueue`/`writeChain` di `src/core/db/stores/project-db.store.ts`); DB dan log operasi tidak boleh memuat handle atau objek `File`.
- Input dianggap bermusuhan: validasi dan batasi file, field DB, nama folder. Tanpa `dangerouslySetInnerHTML` untuk data tak tepercaya; SVG hanya via `<img>`.
- Layout satu arah: `app → features → shared`, dengan mesin tanpa UI di `src/core` (impor dari luar hanya lewat pintu `@/core/<mesin>`: `ports`, `project`, `catalog`, `collections`, `db`, `files`, `folders`, `recent`, `media`, `session`); impor lewat `index.ts` tiap slice (ditegakkan `bun run check:architecture` dan oxlint). Pembaruan katalog bersama hanya lewat `src/core/catalog/services/catalog.service.ts`.
- Format baru hanya ditambahkan di `src/core/media/helpers/file-formats.helpers.ts`.
- Cabut blob URL, hentikan worker WASM; async yang tampil ke pengguna dibungkus try/catch/finally dan menampilkan toast.
- Dependensi produksi seminimal mungkin; `bun audit` harus bersih.
- Jangan ubah tanpa alasan kuat: CSP/header di konfigurasi nginx dalam `Dockerfile` dan `firebase.json`, patch worker libraw dan timeout 20 detik, versi skema DB `"2.0"`.

---

## 6. Peta fitur

### 6.1 Ringkasan status

| #   | Fitur                                              | Status       | Catatan                                                              |
| --- | -------------------------------------------------- | ------------ | -------------------------------------------------------------------- |
| F1  | Buka folder lokal & scan level atas                | Shipped      | Tidak rekursif                                                       |
| F2  | Urutan kronologis                                  | Shipped      | EXIF/mediainfo → fallback `lastModified`                             |
| F3  | Preview raster, SVG, ICO                           | Shipped      | Via `<img>` blob URL                                                 |
| F4  | Preview RAW                                        | Shipped      | JPEG tertanam, fallback `libraw-wasm`                                |
| F5  | Preview video                                      | Shipped      | Pemutar native; tergantung codec browser                             |
| F6  | HEIC/HEIF                                          | Partial      | Bisa disortir, **tidak bisa di-preview**                             |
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
| F21 | Dialog Pengaturan (`?`): Tentang, Tampilan, Pintasan dan MCP (keduanya hanya layar >= 720 px dengan pointer halus), Changelog | Shipped | Menggantikan halaman `/help` (dihapus); tema, aksen, bahasa, kurangi animasi ada di tab Tampilan |
| F22 | Dialog pintasan keyboard (`?`)                     | Shipped      | Tab "Pintasan" pada dialog Bantuan                                   |
| F24 | Tutup proyek (navbar) + Proyek terbaru (welcome)   | Shipped      | Daftar di IndexedDB, virtual scroll > 5 baris, menu ⋮ hapus dari daftar, versi app |
| F23 | Mobile (bar aksi bawah, sheet panel, swipe, pinch) | Shipped      | Di bawah 720 px panel folder/info jadi sheet (720–1079 px detail melayang) |
| F24 | Redo                                               | **Not built**| Backlog (FR-C1)                                                      |
| F25 | Rename / template nama                             | **Not built**| Nama asli dipertahankan                                              |
| F26 | Scan rekursif                                      | **Not built**| Non-goal N3 / Could                                                  |
| F27 | Ekspor laporan sortir                              | **Not built**| Backlog (FR-C7)                                                      |
| F28 | Pengalih bahasa EN/ID                              | Shipped      | tab Tampilan di dialog Pengaturan; default Inggris                         |
| F30 | Notifikasi toast + indikator aktivitas + status bar | Shipped      | Aktivitas file di top bar; toast kanan-bawah untuk sisanya; status bar 24 px berisi hitungan |
| F29 | Pintasan untuk folder ke-10 dan seterusnya         | Partial      | Hanya 9 folder pertama mendapat angka otomatis; pintasan tiap folder bisa diganti ke tombol lain yang tidak dicadangkan |
| F31 | Katalog bersama: rating, label warna, flag pick/reject, `FilterBar` | Shipped | 2.8.0; `.creative-suite.json` (+ `.bak`), koleksi folder, banner kerusakan katalog dan perubahan eksternal |
| F32 | Server MCP + jembatan WebSocket ke tab           | Shipped      | 2.8.0; `mcp/`, Pengaturan > MCP, aktif manual, hanya desktop         |

### 6.2 Buka folder dan scan (F1)

- Satu tombol **"Buka folder"** memanggil `window.showDirectoryPicker()`.
- Scan memakai `dirHandle.values()`, **hanya level atas**. Yang masuk daftar: entri bertipe file dengan ekstensi terdaftar. Sub-folder dan file DB dilewati. Folder juga bisa diseret ke layar sambutan, dan URL `/project/<id>` membuka ulang proyek (layar "Izinkan akses dan lanjutkan", karena browser meminta izin lagi).
- Folder kosong atau tanpa file didukung tetap pada state kosong.
- Browser tanpa API: toast "Browser tidak mendukung File System Access API" dan pesan untuk memakai Chrome/Edge/Opera terbaru.
- Membatalkan picker (`AbortError`) tidak dianggap error; kembali diam ke state awal.
- Membuka folder baru: blob URL dicabut; antrean RAW, set gagal-decode, antrean metadata, tumpukan undo, seleksi, error, dan operasi direset.
- **Penjaga keluar halaman:** bila ada foto termuat dan pengguna berpindah rute, dialog in-app ("Tinggalkan halaman ini?", tombol Tetap di sini / Tinggalkan; sebelumnya `window.confirm`) memberi tahu bahwa folder akan ditutup (progres sudah tersimpan). Handle folder hanya ada di memori.
- Tidak ada batas ukuran file atau jumlah item saat scan. Grid dipaginasi hanya demi performa.

### 6.3 Urutan kronologis (F2)

- Terlama lebih dulu. Prioritas kunci urut:
  - **Gambar:** EXIF `DateTimeOriginal` → `DateTimeDigitized` → `DateTime`.
  - **Video:** tanggal QuickTime / mediainfo (Encoded → Recorded → Tagged → File_Modified).
  - **Lainnya / gagal:** `File.lastModified`.
- Seri sama diurut `name.localeCompare`.
- Tanggal diekstrak oleh **8 worker** paralel, hanya untuk file yang belum punya cache metadata; membuka ulang folder yang sudah ter-cache nyaris instan. Progres toast: "Membaca tanggal foto n/total…" (diperbarui tiap 8 file).
- Format tanggal yang diterima: `"2023:01:02 13:04:05"`, ISO 8601 dengan `T`, `"2023-01-02 13:04:05"`, dan `"UTC 2023-01-02 13:04:05"` (mediainfo). String tak terurai → `null` → pakai `lastModified`.

### 6.4 Preview (F3–F6)

| Jenis             | Perilaku                                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Raster/SVG/ICO    | `<img>` dari blob URL. Gagal decode → blob URL dibuat ulang dan dicoba hingga 2 kali, lalu spinner disembunyikan. SVG **hanya** lewat `<img>` sehingga skrip tak jalan. |
| Video             | `<video controls>` native dari blob URL. Tanpa transcode; AVI/WMV/MKV/FLV bergantung codec OS. Tanpa zoom/loupe.                                             |
| HEIC/HEIF         | Tidak ada preview. Tampil ikon dan label format ("Preview tidak tersedia"); tetap bisa disortir.                                                           |
| RAW               | Didekode **hanya untuk foto RAW saat ini**, sesuai permintaan, satu per file. Status: "Mendecode RAW…" / "Ini mungkin memerlukan waktu beberapa detik".      |

**Pipeline RAW** (`src/app/platform/raw-decoder.ts`, adaptor `DecoderPort`; mesin hanya memanggilnya lewat port):

1. Pindai byte file untuk penanda JPEG `FF D8 FF` (SOI). Tiap kandidat membentang dari SOI ke SOI berikutnya (atau EOF), maks 40 MB.
2. Baca ukuran frame dari header tiap kandidat (tanpa dekode), ambil yang **terlebar**, dekode terskala dengan `createImageBitmap` (`resizeQuality: "low"`) dan encode ulang ke JPEG dengan sisi terpanjang ≤ 2048 px (kualitas 0,85). Pekerjaan ini (baca file, dekode, encode) berjalan di **worker** (`raw-preview.worker.ts`, kolam di `raw-preview-pool.ts`: 3 worker untuk preview, 2 untuk thumbnail) supaya thread utama tidak terblokir; tanpa worker atau `OffscreenCanvas` jalur yang sama berjalan di thread utama. File tanpa header terbaca memakai jalur lama: validasi hingga 6 kandidat terbesar dengan dekode penuh.
3. Bila lebar ≥ 800 px ("tajam") → pakai.
4. Bila tidak, dan file ≤ 80 MB → dekode `libraw-wasm`: thumbnail tertanam dulu, lalu dekode sensor setengah ukuran (`halfSize`, AHD `userQual: 3`, sRGB, 8-bit, white balance kamera), dijaga **timeout 20 detik**.
5. Hasil serba putih (≥ 95% sampel byte = 255) dianggap gagal.
6. Pilihan terakhir: preview tertanam kecil, atau `null` ("Preview tidak tersedia").
7. Worker di-`terminate()` setelah setiap dekode. Worker libraw ditambal (`patchLibRawWorker`) karena bug hulu yang membuat promise menggantung saat error.
8. Dekode gagal dicatat dalam set gagal dan **tidak diulang** selama folder terbuka.
9. Thumbnail filmstrip/grid untuk semua RAW didekode di latar belakang dengan **3 antrean**, hanya jalur JPEG tertanam, 512 px, masing-masing sekali coba.

### 6.5 Panel metadata (F7)

- **Foto** ("Informasi Foto"): kamera (make/model), lensa, ISO, shutter, aperture, focal length, tanggal, ukuran file, dimensi, megapiksel (1 desimal).
- **Video** ("Informasi Video"): durasi, fps, codec video dan audio, bitrate, dimensi, ukuran, tanggal.
- Nilai kosong ditampilkan `-`. Tanggal diformat mengikuti bahasa UI (sejak 2.8.2; sebelumnya selalu `id-ID`).
- Ekstraksi **malas**: hanya foto saat ini serta tetangga ±1; hanya 2 MB pertama untuk gambar (`MAX_HEADER_BYTES`); ter-cache di memori dan DB (debounce 1,5 detik, di-flush saat unmount).
- Ekstraksi gagal → objek default (ukuran file saja) + `console.warn`.
- **Keterbatasan diketahui:** `MediaInfoModule.wasm` tidak ikut dibuild, sehingga metadata video turun ke nilai default (tanpa crash).

### 6.6 Sortir 1–9 (F8)

- Pemicu: tombol angka, tombol folder di sidebar (`FolderManager`), atau tombol berwarna di bar aksi mobile.
- Sukses → catat `fileName → folderId`, tambah `SortOperation` sukses, dorong entri undo, **maju satu foto** (dijepit di indeks terakhir), simpan ke DB.
- Gagal → tercatat sebagai operasi `success:false`, error ditampilkan, **tidak maju**. Folder tujuan tak ditemukan: "Folder target tidak ditemukan".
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
- Bila folder tujuan sudah hilang: "Tidak bisa undo: folder target tidak ditemukan". Menghapus sebuah folder juga membuang entri undo miliknya.
- Setelah reload, sortir yang dipulihkan dari DB **tidak bisa di-undo**.
- `U` / tombol "Belum disortir" maju ke foto belum tersortir berikutnya (melingkar). Jika semua tersortir: alert hijau "Semua N foto sudah disortir 🎉".

### 6.10 Kelola folder tujuan (F13)

- Folder tujuan adalah **sub-folder nyata** yang dibuat di folder akar (`getDirectoryHandle(name, {create:true})`).
- Nama kosong → "Folder N". Duplikat ditolak tanpa membedakan huruf besar/kecil.
- **Validasi nama** (`folder-name.ts`) menolak: kosong setelah trim; > 200 karakter; `.` atau `..`; karakter `\ / : * ? " < > |`; karakter kontrol U+0000–U+001F; berakhir titik atau spasi; nama perangkat Windows `CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9` (dengan atau tanpa ekstensi). Spasi dan tanda hubung boleh.
- Pintasan `1`–`9` diberikan otomatis ke 9 folder pertama; folder ke-10 dan seterusnya tanpa pintasan (klik saja). Pintasan **bisa diganti** per folder ke tombol lain (satu karakter, tanpa modifier), kecuali tombol yang dicadangkan (`U`, `P`, `X`, `Space`, panah, `Esc`, `Enter`, `Tab`, `?`) atau yang sudah dipakai folder lain. Nomor otomatis **tidak diatur ulang** setelah penghapusan.
- 7 warna preset siklus lewat token `--folder-1`…`--folder-7` (kelas `bg-folder-1`…`bg-folder-7`), ditambah **warna kustom** yang dipilih di pemilih warna (sel kustom berbentuk cincin pelangi di popover folder) dan disimpan sebagai `#rrggbb` kanonik (huruf kecil, enam digit) di `folders[].color`. `bg-folder-8` (netral/stone) adalah warisan: masih dibaca dan ditampilkan, juga menjadi warna cadangan untuk nilai tak dikenal, tetapi tidak lagi ditawarkan. `normalizeFolderColor` memetakan warna lama `bg-*-500` ke token baru dan merapikan hex (huruf besar dan tiga digit menjadi enam digit kecil) saat dibaca; file tidak ditulis ulang sampai penyimpanan berikutnya. Warna kustom dicat lewat `style` inline hanya setelah lolos regex ketat `#rrggbb` (`folderPaint`, `src/shared/lib/paint.ts`), dengan teks hitam atau putih yang lebih terbaca. Warna dan pintasan tiap folder bisa diganti dari popover folder.
- **Pemilih warna** (`ColorPicker`, `src/shared/components/ui/color-picker.tsx`; komponen design system `design-system/components/ColorPicker`): kartu 232 px dengan area saturasi/kecerahan, slider hue, kolom hex (3 atau 6 digit, dengan atau tanpa `#`), dan pipet bila peramban punya `EyeDropper`. Pratinjau langsung; warna disimpan sekali saat pointer dilepas, Enter, atau hasil pipet. Escape menutup dan mempertahankan yang sudah disimpan (hanya pratinjau langsung yang dibuang). Keyboard: panah 1 unit, Shift+panah 10. Target sentuh 44 px. Baris Label di panel katalog memakai pemilih yang sama (Tidak ada + 5 preset + sel kustom).
- **Menghapus folder** (`clearSortFolder`, `file-ops.ts`) hanya membersihkan file yang berasal dari NATA: salinan (mode Copy) dihapus, file hasil Cut dikembalikan ke folder akar dengan nama unik; folder dihapus bila kosong, bila ada isi lain (sub-folder, file tak dikenal) folder tetap ada dengan toast info. Tombol hapus membuka dialog konfirmasi dulu (fokus awal pada "Keep folder"); tidak bisa di-undo setelah dikonfirmasi. Pemetaan dan entri undo folder itu ikut dibuang. _(Sebelumnya `removeEntry(..., {recursive:true})` menghapus seluruh isi; OBSOLETE per 2.8.x.)_
- Saat resume, folder yang tercatat tapi hilang di disk dilewati dengan toast "Folder X tidak ditemukan, dilewati", dan pemetaannya dibuang.

### 6.11 Multi-select dan batch sort (F14)

- Cara memilih: kotak centang di thumbnail; **Shift+klik** (rentang — jika item yang diklik sudah terpilih, seluruh rentang dibatalkan); tombol "Pilih belum disortir"; `Ctrl/Cmd+A` (grid); `Esc` membersihkan (grid).
- Saat ada seleksi, tombol angka atau tombol folder menyortir **seluruh seleksi** (tanpa maju), lalu seleksi dibersihkan. Kegagalan per file tercatat sebagai operasi gagal; ringkasan "N file diproses, M gagal".
- `BatchActionBar` tetap di bawah layar berisi tombol folder berwarna dan tombol X.

### 6.12 Filmstrip dan grid (F15)

- **Single view:** `ContentViewer` + `Filmstrip` (virtual scroll horizontal, otomatis memusatkan foto saat ini). Filter adalah tombol Filter di top bar (semua ukuran layar, mode Grid dan Single): membuka menu (`FilterPopover`) berisi deret ikon (bintang rating minimum, lingkaran label dengan "Custom" yang cocok dengan label hex mana pun, Dipilih (bendera bercentang) / Tanpa flag (bendera outline) / Ditolak (bendera bersilang)), chip Belum disortir, dan baris Folder (chip folder sortir sebagai carousel satu baris yang digeser ke samping; foto di salah satu folder terpilih tampil). Halaman hanya menampilkan hitungan dan Reset saat filter aktif; filter mempersempit viewer, grid, dan filmstrip. Di mode Single desktop panel kiri yang memberi tanda; di HP baris itu (`MarksBar`) memberi tanda pada foto (bintang, Dipilih / Tanpa flag / Ditolak, lingkaran label) dan sheet Sort hanya berisi folder.
- **Grid:** divirtualisasi per baris (`useVirtualizer`; hanya baris dekat viewport ada di DOM, tiap baris diukur). Kolom: 2 (default, HP), 3 (sm), 4 (md), 5 (xl); semua sel berukuran sama (gambar dipotong ke 3:2) dan cukup besar untuk dinilai (sekitar 130 px atau lebih). Filmstrip: item 144 x 96 px di desktop (strip 112 px) dan 96 x 64 px di HP (strip 80 px). _(Paginasi `PAGE_SIZE = 60` + IntersectionObserver: OBSOLETE sejak 2.8.0.)_ Klik thumbnail membuka single view. Saat grid dibuka kembali, ia di-scroll ke foto yang sedang aktif (hanya viewport grid, bukan halaman).
- Thumbnail: lencana warna folder bila tersortir, ring aksen 2 px bila saat ini atau terpilih (kotak centang di pojok membedakan; ring fokus dua-tona terpisah); placeholder ikon + label format untuk video / non-previewable.

### 6.13 Zoom, pan, loupe (F16)

| Aspek       | Nilai                                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------- |
| Skala       | 1× – 5× (`MIN_SCALE`/`MAX_SCALE`)                                                              |
| Roda mouse  | Zoom (`scale -= deltaY * 0.0015 * scale`)                                                      |
| Dobel klik/tap | Toggle 1× ↔ 2×                                                                              |
| Drag        | Pan, hanya saat sedang zoom                                                                    |
| Pinch       | Zoom di layar sentuh                                                                           |
| Swipe 1 jari| Navigasi, hanya saat tidak zoom, ambang 50 px                                                  |
| Tombol      | +/− (langkah 0,5) dan reset di pojok kanan bawah                                               |
| Loupe       | Lingkaran 176 px, 2,5×, mengikuti kursor, **desktop saja** (`md:block`), hilang saat zoom transform |

### 6.14 Log operasi, statistik, tema, bantuan, PWA

- **Log operasi:** UI menampilkan 3 operasi terakhir (ikon centang hijau / silang merah); DB menyimpan hingga 50 (ring buffer). Tiap catatan: `photoName, folderId, folderName, mode, success, error?, timestamp`. Kartu disembunyikan bila kosong.
- **Statistik:** total, tersortir, belum, operasi sukses/gagal. `ProgressBar` menampilkan "Foto n/total".
- **Tema:** `dark | light | system`, **default dark**; disimpan di `localStorage["nata-sort-theme"]`; kelas `dark` pada `<html>`, dipasang sebelum cat pertama oleh `src/app/theme-init.ts` (disajikan same-origin sebagai `/theme-init.js`, CSP tidak dilonggarkan; nilai tersimpan divalidasi, jatuh ke default gelap). Suite hanya punya dua tema: `ThemeProvider` bertipe `dark | light`, nilai lama "system" dianggap default gelap, dan tidak ada opsi mengikuti OS. Aksen (`nata` teal, `rona`, `kala`) dan "Kurangi animasi" (`data-reduce-motion`) juga disimpan di localStorage (`nata-sort-accent`, `nata-sort-reduce-motion`).
- **Dialog Pengaturan:** satu tombol `?` (bernama "Keyboard shortcuts" bila membuka Pintasan; menu hanya di bawah 1080 px dengan proyek terbuka, berisi Show/Hide details dan Keyboard shortcuts; di layout ponsel menjadi tombol Show/Hide details langsung, tanpa menu, dan tanpa proyek tidak ada) membuka dialog yang selalu mendarat di **Tentang** (kecuali pemanggil meminta tab lain: tombol Bantuan dan `?` membuka **Pintasan**; sejak 2.10.0 tombol Pengaturan tidak lagi mewarisi tab sebelumnya). Tab (`SettingsPanel.tsx`): **Tentang**, **Tampilan** (Bahasa EN/ID, Tema Terang/Gelap, Aksen NATA/RONA/KALA, Kurangi animasi, petunjuk pintasan), **Pintasan** dan **MCP** (keduanya hanya bila `(min-width: 720px) and (pointer: fine)`; di layout ponsel kedua tab tidak ditawarkan; lihat di bawah) dan **Changelog** (timeline dari `CHANGELOG.md`, virtual scroll via `@tanstack/react-virtual`, dimuat lazy). Tersedia juga dialog **Suite workflow** (4 langkah: Sortir, Edit, Video, agen AI opsional; judul langkah NATA dan RONA menaut ke aplikasinya, KALA berlabel "Coming soon"); tombolnya ada di Tentang bersama **Install NATA** dan tautan GitHub. Lebar ≥ 640 px: daftar tab vertikal di kiri; lebih sempit: baris tab horizontal di atas. Rute `/help` sudah dihapus; navigasi utama otomatis tersembunyi selama hanya ada satu rute.
- **Katalog bersama dan MCP (2.8.0):** rating (`Shift+1`…`5`), label warna (`Shift+6`…`9`), dan flag pick/reject (`P`/`X`) disimpan di `.creative-suite.json` (cadangan `.creative-suite.json.bak`, ditulis hanya lewat `src/core/catalog/services/catalog.service.ts`; `schemaVersion` 2: file v1 masih dibaca dan ditulis ulang sebagai v2, build yang hanya mengenal v1 membukanya read-only, versi di atas 2 read-only) sehingga RONA dan KALA melihatnya; tiap folder tujuan adalah koleksi di katalog. Ada banner kerusakan katalog (dengan pemulihan) dan banner "proyek berubah di luar NATA". Server MCP (`mcp/server.ts`, `bun run mcp`; paket disajikan di `<origin>/mcp`, dengan `ws` sebagai satu-satunya dependensi runtime dan Node >= 24) terhubung ke tab terbuka lewat WebSocket loopback `41174` (mati secara default, dinyalakan di Pengaturan > MCP, hanya desktop); alat: daftar/penandaan foto (`set_marks` menerima `label` berupa preset, `none`, atau `#rrggbb` huruf kecil; label hex disimpan sebagai `colorLabel: "#rrggbb"`), rencana dan eksekusi sortir, kelola folder, mode, undo.
- **Toast:** `StatusIndicator` (kanan-bawah desktop, tengah-atas di phone); dua live region (polite, dan assertive untuk error); tidak mengambil fokus; jeda saat hover/fokus; sukses hilang dalam 3 detik, **error bertahan sampai ditutup**, loading sampai dibersihkan; toast kembar hanya tampil sekali; tombol tutup.
- **Indikator aktivitas (top bar, kiri tombol Tutup proyek):** spinner putih (memuat / menyimpan), centang hijau (tersimpan), silang merah (gagal) + pesan ("Memindahkan x…", "x selesai", diam = "Tersimpan"). Desktop selalu menampilkan pesan; ponsel menyimpan ikon dan pesan hanya muncul saat ada aktivitas (sukses hilang dalam 3 detik). Gagal menetap sampai diklik atau operasi berikutnya dimulai. Dipakai oleh pesan berikon `file`/`db` (sortir, undo, simpan DB, baca project); toast untuk sisanya.
- **Status bar (≥ 720 px, 24 px):** indikator aktivitas di kiri; jumlah foto, sisa belum disortir, jumlah terpilih di kanan.
- **Tab Pintasan:** `ShortcutsList` (daftar hard-coded; tidak memuat `Esc`), diekspor dari modul `shortcuts-help` dan dirender oleh `SettingsPanel` (modul `settings`).
- **PWA:** `registerType: "prompt"` (service worker baru menunggu sampai pengguna menerima banner pembaruan; tanpa `skipWaiting`); manifest standalone, `theme_color`/`background_color` `#1C1C1C`, ikon 192/512 + maskable 512 (ubin ink `#111111` dengan mark NATA); Workbox precache `js, css, html, wasm, svg, png, ico, woff2` dengan batas 4 MB per file (agar WASM libraw ≈ 1,3 MB masuk); `navigateFallback: /index.html`; service worker didaftarkan lewat `virtual:pwa-register` di `src/shared/stores/pwa.store.ts` (tanpa skrip inline, menjaga CSP); `/mcp` dikecualikan dari precache dan fallback navigasi. PWA nonaktif saat dev.
- **Mobile / tablet:** tata letak mengikuti lebar: ≥ 1080 px tiga kolom; 720–1079 px panel folder + kanvas dengan panel detail melayang dari kanan; < 720 px layout ponsel dengan panel sebagai sheet. `MobileActionBar` (single view tanpa seleksi) berisi Previous, Sort, Grid, Next; panel folder dibuka ke sheet, detail dari menu bantuan.

### 6.15 Persistensi dan resume (F18)

- File `.nata-sort-db.json` di dalam folder yang dibuka, JSON ber-indentasi 2 spasi, `version: "2.0"`.
- **Tidak ada timer autosave**: setiap mutasi langsung ditulis. Metadata di-debounce 1,5 detik.
- Saat dibuka: folder, pemetaan, mode, `currentIndex` (dijepit), dan log operasi dipulihkan.
- Hapus file DB = proyek direset.
- Skema selengkapnya di [Bagian 11.5](#115-skema-database-nata-sort-dbjson).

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

Grid → centang / Shift+klik / "Pilih belum disortir" / `Ctrl+A` → tekan angka atau klik tombol folder di bar bawah → seluruh seleksi disortir sebagai **satu** langkah undo → seleksi dibersihkan.

### 7.3 Edge flows

| Situasi                                  | Perilaku                                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Picker dibatalkan                        | Kembali diam ke state kosong                                                                     |
| Browser tak didukung                     | Toast + pesan untuk memakai Chrome/Edge/Opera                                                    |
| DB tidak ada                             | Dibuat baru tanpa peringatan                                                                     |
| DB korup / bentuk salah / versi beda     | Toast ("Database rusak, dibuat ulang" / "Format database tidak valid, dibuat ulang" / "Database versi X tidak kompatibel, dibuat ulang"), file lama disalin dulu ke `.nata-sort-db.unreadable-<waktu>.json` (toast), baru DB baru dibuat; bila salinan gagal atau versi DB lebih baru dari 2.0, file tidak diganti dan sesi tidak menyimpan ke file itu |
| Folder tercatat hilang                   | Dilewati dengan toast; pemetaannya dibuang                                                       |
| Decode RAW gagal                         | Dicatat, tidak diulang; tampil "Preview tidak tersedia"                                          |
| Sortir gagal                             | Operasi gagal tercatat, error tampil, tidak maju                                                 |
| Sortir ulang foto tersortir              | Pemetaan ditimpa; salinan lama tetap di disk                                                     |
| Pindah rute saat ada foto                | Dialog in-app penjaga keluar halaman (Tetap di sini / Tinggalkan)                                |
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
| `Ctrl/Cmd+Z`            | Undo                                         | Single view                          |
| `Shift+1`…`5` / `Shift+0` | Rating 1–5 / hapus rating (katalog)       | Single, grid, filmstrip              |
| `Shift+6`…`9`           | Label warna (katalog)                        | Single, grid, filmstrip              |
| `P` / `X`               | Flag pick / reject (katalog)                 | Single, grid, filmstrip              |
| `Ctrl/Cmd+A`            | Pilih / batal pilih semua                    | **Grid saja**                        |
| `Esc`                   | Bersihkan seleksi (juga menutup panel detail melayang) | **Grid saja** (panel detail: < 1080 px) |
| `Shift+klik`            | Pilih rentang (toggle)                       | Thumbnail, single dan grid           |
| `Enter`                 | Tambah folder                                | Di dalam input nama folder           |
| Roda mouse / dobel klik | Zoom                                         | Area gambar                          |
| Geser ≥ 50 px           | Navigasi                                     | Layar sentuh, tidak saat zoom        |
| Pinch / drag / dobel tap| Zoom / pan / toggle 2×                       | Layar sentuh                         |
| Tombol `?`              | Buka dialog pintasan                         | Toolbar                              |

### 8.2 Kapan pintasan diabaikan

- Fokus berada di `<input>`, `<textarea>`, atau `contenteditable`.
- Ada `dialog[open]`.
- `e.defaultPrevented` sudah true.
- `Ctrl`, `Meta`, atau `Alt` ditekan (kecuali `Z` dan `A` sesuai tabel).

> **Catatan penting:** pintasan sortir/navigasi didaftarkan oleh `ContentViewer`, sehingga **tidak aktif di grid view**. Di grid hanya `Ctrl/Cmd+A`, `Esc`, dan pintasan katalog (`Shift+angka`, `P`, `X`) yang bekerja.

---

## 9. Format yang didukung

Pencocokan berdasarkan ekstensi terakhir, tidak peka huruf besar/kecil. Hanya ekstensi terdaftar yang dipindai. Format baru **hanya** ditambah di `src/core/media/helpers/file-formats.helpers.ts`.

| Kategori          | Ekstensi                                                                                      | Preview                              |
| ----------------- | --------------------------------------------------------------------------------------------- | ------------------------------------ |
| JPEG              | `.jpg .jpeg .jpe`                                                                             | Ya                                   |
| PNG / GIF / WebP / AVIF | `.png` `.gif` `.webp` `.avif`                                                           | Ya (GIF beranimasi diputar)          |
| BMP / TIFF        | `.bmp .dib` / `.tiff .tif`                                                                    | Ya                                   |
| Vektor / ikon     | `.svg` `.ico`                                                                                 | Ya (SVG via `<img>` blob)            |
| HEIC / HEIF       | `.heic .heif`                                                                                 | **Tidak** (bisa disortir)            |
| RAW Canon         | `.cr2 .cr3 .crw`                                                                              | Dekoder RAW                          |
| RAW Nikon         | `.nef .nrw`                                                                                   | Dekoder RAW                          |
| RAW Sony          | `.arw .srf .sr2`                                                                              | Dekoder RAW                          |
| RAW Fuji          | `.raf`                                                                                        | Dekoder RAW                          |
| RAW Panasonic     | `.rw2 .raw`                                                                                   | Dekoder RAW                          |
| RAW Olympus       | `.orf`                                                                                        | Dekoder RAW                          |
| RAW Pentax        | `.pef .ptx`                                                                                   | Dekoder RAW                          |
| RAW Leica / DNG   | `.dng .rwl`                                                                                   | Dekoder RAW                          |
| RAW Hasselblad    | `.3fr`                                                                                        | Dekoder RAW                          |
| RAW Sigma         | `.x3f`                                                                                        | Dekoder RAW                          |
| Video             | `.mp4 .m4v .webm .ogv .mov .qt .avi .wmv .mkv .flv .mpeg .mpg .mpe .ts .3gp .3g2`             | Ya, **bila browser bisa memutar codec-nya** |

Catatan:

- `.ts` diperlakukan sebagai MPEG Transport Stream (video), sehingga file TypeScript di sebuah folder akan ikut terdeteksi.
- Fungsi bernama `isSupportedImage` juga meloloskan video.
- Kategori internal: `standard | raw | vector | video | other`.

---

## 10. Aturan bisnis dan batas (constants)

| Konstanta                           | Nilai           | Arti                                                | Lokasi                                              |
| ----------------------------------- | --------------- | --------------------------------------------------- | --------------------------------------------------- |
| `MAX_UNDO`                          | 20              | Kedalaman undo                                      | `core/project/constants/project.constants.ts`                 |
| `MAX_OPERATIONS`                    | 50              | Log operasi tersimpan                               | `core/db/stores/project-db.store.ts`             |
| Operasi tampil di UI                | 3               | Kartu log                                           | `features/inspector/components/OperationLog.tsx`     |
| `MAX_SORTED_ENTRIES`                | 100.000         | Batas pemetaan saat load                            | `core/db/stores/project-db.store.ts`             |
| `MAX_METADATA_ENTRIES`              | 100.000         | Batas cache metadata saat load                      | `core/db/stores/project-db.store.ts`             |
| `MAX_FOLDERS`                       | 1.000           | Batas folder di DB                                  | `core/db/stores/project-db.store.ts`             |
| `DB_VERSION`                        | `"2.0"`         | Versi skema (beda versi = reset)                    | `core/db/stores/project-db.store.ts`             |
| Panjang nama folder                 | 200             | Karakter                                            | `core/folders/helpers/folder-name.helpers.ts`               |
| Folder berpintasan otomatis / warna | 9 / 7           | Warna preset = token `--folder-1`…`--folder-7`, atau hex kustom (`bg-folder-8` warisan) | `core/session/services/session.service.ts`, `core/project/constants/project.constants.ts` |
| Worker ekstraksi tanggal (`METADATA_CONCURRENCY`) | 8 | Paralel saat scan                                 | `core/project/constants/project.constants.ts`                 |
| Worker thumbnail RAW                | 3               | Latar belakang                                      | `core/session/services/session.service.ts`                           |
| Debounce persist metadata (`METADATA_PERSIST_DEBOUNCE_MS`) | 1.500 ms |                                              | `core/project/constants/project.constants.ts`                 |
| `MAX_HEADER_BYTES`                  | 2 MB            | Bagian awal gambar yang dibaca EXIF                 | `core/media/services/metadata.service.ts`                            |
| `MAX_FULL_DECODE_BYTES`             | 80 MB           | Batas dekode penuh libraw                           | `app/platform/raw-decoder.ts`                       |
| `MAX_CANDIDATE_BYTES`               | 40 MB           | Per kandidat JPEG tertanam                          | `app/platform/raw-embedded.ts`                      |
| Kandidat JPEG divalidasi            | 6               |                                                     | `app/platform/raw-decoder.ts`                       |
| `SHARP_PREVIEW_MIN_WIDTH`           | 800 px          | Ambang "tajam"                                      | `app/platform/raw-decoder.ts`                       |
| `MAX_PREVIEW_DIM`                   | 2048 px         | Sisi terpanjang preview ter-cache                   | `app/platform/raw-decoder.ts`                       |
| `RAW_THUMB_DIM`                     | 512 px          | Thumbnail filmstrip/grid                            | `app/platform/raw-decoder.ts`                       |
| `LIBRAW_TIMEOUT_MS`                 | 20.000 ms       | Per langkah libraw                                  | `app/platform/raw-decoder.ts`                       |
| Retry decode gambar                 | 2               |                                                     | `features/viewer/components/ContentViewer/hooks/usePhotoLoad.ts` |
| `PAGE_SIZE` grid                    | 60              | OBSOLETE (2026-12-13): grid kini virtual scroll     | —                                                   |
| `LOUPE_SIZE` / `LOUPE_ZOOM`         | 176 px / 2,5×   |                                                     | `features/viewer/constants/loupe.constants.ts`       |
| `MIN_SCALE` / `MAX_SCALE`           | 1 / 5           |                                                     | `features/viewer/constants/zoom.constants.ts`       |
| `SWIPE_THRESHOLD`                   | 50 px           |                                                     | `features/viewer/constants/zoom.constants.ts`       |
| Toast tersimpan / kedaluwarsa       | 3 / 3 detik     | Hanya sukses; error menetap sampai ditutup; loading menetap | `shared/stores/status.store.ts`            |
| Port jembatan MCP (loopback WebSocket) | 41174        | Tercantum di `connect-src` CSP                      | `Dockerfile`, `firebase.json`, `mcp/`               |
| Batas file precache PWA             | 4 MB            |                                                     | `vite.config.ts`                                    |
| Port server / healthcheck           | 8080 / `/healthz`|                                                    | `Dockerfile`                                        |

---

## 11. Arsitektur ringkas

### 11.1 Layout kode (tiga lapisan, satu arah)

Mesin headless (`src/core`) tidak tahu React, DOM, i18next, maupun zustand-react; `src/app` adalah adaptor yang memberinya port browser dan mengikatnya ke React; `src/features/*` hanya menggambar UI.

```
src/
  core/       MESIN (TypeScript murni; `tsconfig.core.json` tanpa lib DOM). Hanya pintu `index.ts` tiap mesin yang boleh diimpor dari luar:
    ports/      @/core/ports: FolderPort, KeyValuePort, RecordStorePort, DecoderPort, Notice/CoreError, configureCore
    project/    @/core/project: model domain dasar (tipe PhotoFile/SortFolder/..., warna, audit, penghitung simpan, project.constants.ts)
    catalog/    @/core/catalog: katalog bersama `.creative-suite.json` (tanda, pencocokan, pelacakan pindah)
    collections/ @/core/collections: tiap folder tujuan sebagai koleksi di katalog
    db/         @/core/db: DB proyek `.nata-sort-db.json` dan pembaca DB RONA/KALA
    files/      @/core/files: operasi file pada handle (nama unik, tulis, pindah, assign)
    folders/    @/core/folders: validasi nama dan pintasan folder
    recent/     @/core/recent: proyek terbaru untuk layar awal
    media/      @/core/media: registry format (helpers/file-formats.helpers.ts), services/metadata.service.ts (ExifReader, mediainfo.js), types
    session/    @/core/session: createSession() menampung seluruh sesi sortir (state, subscribe, actions, events); filter, selectors, store
  app/        adaptor dan composition root: App.tsx, main.tsx, theme-init.ts, config/i18n.config.ts,
              binding/useSessionFacade.ts (sesi → hook React), routes/{routes.tsx,SessionLayout.tsx,session-context.ts,with-session.tsx,feature-routes.ts,
              route-discovery.ts,route-fallbacks.tsx}, platform/* (port browser: folder-picker, raw-decoder, recents, decoder, browser),
              session/{install,notices}.ts (memasang port dan menerjemahkan notice jadi toast), i18n/index.ts, errors/GlobalErrorBoundary,
              layouts/{MainLayout,Navbar,ProjectMenu}, providers/AppProviders, styles/{globals.css,tokens.css}
  features/
    (satu folder per modul: index.ts sempit = API publik, README.md, folder per jenis seperti components/hooks/helpers, locales/, tests/)
    welcome/  rute "/" (`pages/WelcomePage`, nav "Sortir", order 0; layar "sorter" yang sama dengan project, satu sesi dari `SessionLayout`): layar awal, daftar proyek terbaru, "lanjutkan proyek": WelcomeView, ResumeProject, RenameProjectDialog
    project/  rute "/project/:projectId?": `pages/ProjectPage` menerima `session` lewat props; tanpa API publik
    editor/   ruang kerja setelah folder terbuka: EditorView (tata letak, pintasan, bar aksi, StatusBar, ProgressBar)
    viewer/   foto besar: ContentViewer (zoom, geser, loupe, swipe, keyboard)
    gallery/  GridView (virtual scroll) dan Filmstrip
    catalog/  CatalogPanel, MarksBar, FilterPopover, FilterSummary, dialog dan banner katalog bersama
    folders/  FolderManager (folder tujuan, pintasan, warna, mode pindah)
    inspector/ MetadataPanel, OperationLog, Stats
    mcp-bridge/ AgentBridge (jembatan tab ↔ server MCP; hook useAgentBridge)
    shortcuts-help/ ShortcutsList, ShortcutHelp
    settings/ SettingsDialog (tab Tentang, Tampilan, Pintasan, MCP, Changelog)
    suite-workflow/ SuiteWorkflowDialog
    media/    tanpa UI/rute: hanya pemformat tampilan (helpers/metadata-format.helpers.ts); API publik di index.ts
  shared/     components/{ui (primitif in-house di atas Base UI), brand (NataMark, BootSplash), feedback (StatusIndicator, ActivityIndicator, UpdateBanner)},
              lib/{utils.ts (cn), app-config.ts, photo-url.ts, catalog-marks.ts, label-keys.ts, format-time.ts, project-picker.ts, validation-text.ts, useMediaQuery.ts, activity.ts, useActivity.ts, usePendingSaves.ts, keys.ts, modal.ts, haptics.ts},
              stores/{status,project,pwa,mcp,settings-dialog,view-mode,shortcut-hints}.store.ts, types/{route,file-system}.types.ts, components/theme-provider.tsx
  test/       preload dan pembantu `bun test` (dom-setup.ts, setup.ts, vite-syntax.ts, node-env.ts, global-mocks/ untuk File System Access, dst.)
  types/      vite-env.d.ts
mcp/          server MCP (server.ts, bridge.ts, tools/, disk.ts, node-folder.ts, confirm.ts, errors.ts, tests/); dibangun ke dist/mcp oleh scripts/build-mcp.ts
scripts/      check-architecture, check-contrast, check-tokens, check-coverage (+ coverage-baseline.json), build-mcp
oxlint/       plugin aturan kustom `nata/*`
design-system/  salinan panduan suite (referensi, hanya-baca; hanya lib/ masuk build Docker)
```

String UI: `locales/{en,id}.json` di folder yang memakainya (11 folder), didaftarkan oleh `src/app/i18n/index.ts` lewat glob `/src/**/locales/*.json`; mesin tidak berisi teks, hanya kode notice yang diterjemahkan adaptor. _(`src/shared/i18n` OBSOLETE sejak 2026-12-13.)_

**Aturan impor** (ditegakkan oleh oxlint dan `scripts/check-architecture.ts`): `shared` tidak boleh mengimpor `features`/`app`; fitur tidak boleh mengimpor `app`; lintas fitur harus lewat `@/features/<nama>` (`index.ts`); kode di luar `src/core` hanya mengimpor lewat pintu tiap mesin (`@/core/<mesin>`); `src/core` tidak mengimpor apa pun di luar dirinya (DOM-free dipaksa `tsconfig.core.json`); siklus impor dilaporkan. Satu override di `.oxlintrc.json` per folder `src/features/*`; tes `oxlint-rules.test.ts` gagal bila fitur baru belum punya override.

**Route discovery:** `import.meta.glob("/src/features/*/routes.ts", {eager:true})` → `collectFeatureRoutes`. Tiap rute `{path, lazy, title?, nav?{label,order}}`; rute tak valid/duplikat dicatat `[routes]` lalu dilewati; halaman dimuat malas. Rute yang meminta sesi (`session: true`) dikelompokkan di bawah satu `SessionLayout` (membuka satu sesi, memasang `AgentBridge` dan banner error, membuangnya saat URL meninggalkan semua rute sesi); `with-session.tsx` memberi tiap halaman sesi itu sebagai prop. Menghapus folder fitur menghapus rutenya. Navbar menampilkan tautan hanya bila rute bernavigasi > 1.

### 11.2 State

| Rumah state                    | Isi                                                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Sesi mesin `createSession()` (`core/session/services/session.service.ts`, ±1.580 baris) | `photos`, `currentIndex`, `folders`, `sortedPhotos`, `moveMode`, `operations`, `undoStack`, `rawPreviewUrls`, `metadataByKey`, status loading/error, filter katalog; `subscribe`, `actions`, dan `events`. **Handle tak pernah masuk state ter-persist.** `app/binding/useSessionFacade.ts` (±150 baris) hanya mengikatnya ke React; `useFileSystem` dan `save.store` sudah tidak ada |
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
 Tampilkan foto saat ini ─► metadata malas (±1) ─► [RAW? DecoderPort → app/platform/raw-decoder, sesuai kebutuhan]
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
| `core/session/services/session.service.ts` (`createSession`)   | Sesi sortir: scan, urutan, sortir/undo, folder, seleksi, filter, katalog; satu-satunya pemilik state sesi |
| `core/db/stores/project-db.store.ts`       | Baca/sanitize/tulis DB; antrean penulis tunggal; semua mutasi lewat `mutateDatabase()`    |
| `core/db/helpers/project-db.helpers.ts`               | Pembaca hanya-baca DB RONA/KALA (`readProjectDb`)                                         |
| `core/files/services/file-ops.service.ts`              | `getUniqueFileName`, `writeFileTo`, `applyAssign` (copy/cut), `clearSortFolder`           |
| `core/folders/helpers/folder-name.helpers.ts`         | `validateFolderName` → `{ok, name}` atau `{ok:false, code, params?}` (kode i18n yang diterjemahkan UI)   |
| `core/media/helpers/file-formats.helpers.ts`           | Registry format (`getFileFormatInfo`, `isPreviewable`, `isSupportedImage`)                |
| `core/media/services/metadata.service.ts`                      | ExifReader untuk gambar, mediainfo.js untuk video, `parseCaptureDate`                     |
| `features/media/helpers/metadata-format.helpers.ts` | Pemformat tampilan metadata (UI saja)                                                     |
| `app/platform/raw-decoder.ts`                 | `decodeRawImage`, `decodeRawThumbnail`, `patchLibRawWorker` (adaptor `DecoderPort`)       |
| `shared/stores/status.store.ts`               | Toast; helper biasa untuk kode non-React                                                  |
| `shared/lib/useMediaQuery.ts`                 | Hook media query; panel desktop/sheet dirender di satu tempat saja                        |
| `core/catalog/services/catalog.service.ts`     | Satu-satunya jalur tulis katalog bersama `.creative-suite.json` (+ `.bak`); tanda di `marks.service.ts`, pelacakan pindah di `track.service.ts`, log audit di `core/project/services/audit.service.ts` |
| `core/recent/services/recent.service.ts`, `app/platform/recents.ts` | Proyek terbaru di IndexedDB `nata-recent-projects` (logika di mesin, penyimpanan di adaptor) |
| `features/mcp-bridge/*`, `mcp/*`              | Jembatan WebSocket tab ↔ server MCP; alat `list_photos`, `plan_sort`, `sort_photos`, dst. `mcp/node-folder.ts` adalah `FolderPort` di atas `node:fs`; `mcp/disk.ts` (server MCP tanpa tab) menulis katalog dan log audit lewat kode mesin yang sama |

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

1. **build** — `oven/bun:1.4.5-alpine` (tanpa Node), salin `package.json` + `bun.lock`, `bun install --frozen-lockfile`, `bun run --bun build`. Dari `design-system/` hanya `lib/` yang masuk konteks build (kontrak jembatan MCP dan rute dev diimpor `vite.config.ts`, `src/`, `mcp/`). `bun run build` juga mengemas server MCP ke `dist/mcp` (`scripts/build-mcp.ts`).
2. **runtime** — `nginxinc/nginx-unprivileged:alpine`; konfigurasi nginx lengkap ditulis lewat heredoc ke `/etc/nginx/conf.d/default.conf`; `dist` disalin ke `/usr/share/nginx/html`; berjalan non-root; `EXPOSE 8080`; `HEALTHCHECK` tiap 30 s (timeout 5 s, start 10 s, 3 retry) menjalankan `wget -q --spider http://127.0.0.1:8080/healthz`.

Repo hanya berisi `Dockerfile` dan `docker-compose.yml` untuk deployment; folder `server/` sudah dihapus.

### 13.3 docker-compose.yml (pengerasan)

Service `web` (image `nata-sort:latest`, container `nata-sort`), `restart: unless-stopped`, port `8080:8080`, `read_only: true`, tmpfs `/tmp` (16 MB; pid dan file sementara nginx), `no-new-privileges`, `cap_drop: ALL`, batas 1,0 CPU / 128 MB (cadangan 32 MB), log `json-file` 10 MB × 3. Tidak ada `init` maupun variabel lingkungan.

### 13.4 Variabel lingkungan

Kontainer **tidak membaca env var apa pun** (`PORT`, `HOST`, `STATIC_DIR`, `TRUST_PROXY`, `NODE_ENV` sudah tidak ada). Port 8080 dan direktori `/usr/share/nginx/html` tertanam di konfigurasi nginx pada `Dockerfile`.

Aplikasi front-end sendiri **tidak membaca env var** dan tidak punya rahasia.

### 13.5 Perilaku server (nginx)

- `server_tokens off`; kompresi gzip (nginx standar tanpa brotli).
- Semua header keamanan dideklarasikan sekali di level `server` dengan `always` (sebuah `location` yang mendeklarasikan ulang `add_header` akan menghapus header turunan, jadi tidak ada yang melakukannya). `Cache-Control` berasal dari `map $uri $cache_control` dan tanpa `always`, sehingga 404 tidak pernah `immutable`.
- Hanya `GET`/`HEAD` (selain itu 405).
- `/healthz` → `ok`; `/.well-known/security.txt` disajikan sebagai berkas biasa.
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
| Metadata video kosong                    | Keterbatasan diketahui: WASM mediainfo tidak ter-emit saat build.                            |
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
| `--fg` `--fg-muted` `--fg-subtle` | `#EDEDED` `#A8A8A8` `#939393` | `#1D1D1D` `#5A5A5A` `#6B6B6B` | Teks                              |
| **`--accent`**            | **`#4FD1C5`** (teal)          | **`#0A6A6D`** (teal)          | Aksi utama, seleksi, progres            |
| `--accent-fg`             | `#06201F`                     | `#FFFFFF`                     | Teks di atas aksen                      |
| `--success` `--warning` `--danger` | `#4CC38A` `#E5B04A` `#FF7A72` | `#1B7A4B` `#8A5A00` `#C2302A` | Status (warna di ikon, bukan pesan) |
| `--brand-accent`          | `#14B8A6`                     | `#14B8A6`                     | Hanya logo (bukan teks)                 |

- **Aksen teal milik NATA** (default; pengguna dapat memilih aksen RONA atau KALA di Pengaturan > Tampilan), bukan Ember RONA; hue ±180° jauh dari `--danger`. Rasio: aksen pada `surface-1` 8,43 (gelap) / 6,11 (terang); teks pada aksen 9,12 / 6,37.
- **Bentuk:** radius 6 / 8 / 12 / 16 px; bayangan hanya popover/toast (`--shadow-e1`) dan dialog (`--shadow-e2`).
- **Gerak:** `--dur-fast` 100 ms, `--dur-base` 160 ms, `--dur-slow` 240 ms, `--ease: cubic-bezier(.2,0,0,1)`; hanya `opacity`/`transform` beranimasi; tekan = skala 0,97. `prefers-reduced-motion` menolkan durasi dan menghentikan shimmer.
- **Fokus:** ring dua-tona (`box-shadow` 2 px dalam + 4 px luar) pada `:focus-visible` di semua elemen.
- **Tipe:** body 14/20, label 13–13,5, caption 12 (minimum), judul sambutan 28/34.
- **Meta/PWA:** `theme-color` terang `#F3F3F3`, gelap `#1C1C1C`; manifest `#1C1C1C`.

### 14.3 Layout responsif

| Lebar              | Layout                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| < 720 px           | Layout ponsel, satu kolom; panel folder (sheet) dan detail (sheet, dari menu bantuan); `MobileActionBar` di bawah (Previous, Sort, Grid, Next; tombol berwarna per folder); swipe 50 px |
| 720–1079 px        | Panel folder + kanvas; panel detail melayang dari kanan lewat menu bantuan                                                          |
| ≥ 1080 px          | 3 panel + status bar 24 px: **folder** (`FolderManager`, `nav`; panel katalog dan `FilterBar` juga di sini), **kanvas** (toolbar Single/Grid, progres, viewer/grid, filmstrip), **detail** (`MetadataPanel`, `OperationLog`, `Stats`, `aside`); tiap panel scroll sendiri (breakpoint di `EditorView.tsx`; lebar panel mengikuti `design-system/`) |

- **Top bar** 48 px datar: mark + wordmark "nata" (juga di layar kecil) dan nama proyek terbuka, pemilih Single/Grid, indikator aktivitas, "Tutup proyek" (saat ada proyek), tombol bantuan `?` dan Pengaturan. Di layar sambutan (tanpa proyek) bar menyusut menjadi dua tombol ikon tanpa latar (Launcher). **Skip link** paling awal; saat rute berganti, fokus pindah ke `main` (kecuali dialog terbuka) dan judul tab menjadi "<layar> — NATA".
- Panel dirender di satu tempat saja (`useMediaQuery("(min-width: 1080px)")` dan `720px` di `EditorView`), jadi id dan perekaman pintasan tidak ganda. Pemilih Single/Grid ada di toolbar kanvas (bukan top bar) karena state `viewMode` milik fitur sorter.
- Media dibatasi `max-h-[75vh]` (di desktop mengisi kanvas) dengan `object-contain`. Target sentuh 44 px lewat varian `pointer-coarse:`.

### 14.4 State UI

Kosong (mark + "Buka folder untuk mulai" + satu tombol "Buka folder"; blok naik berurutan), memuat (tombol `loading`, toast "Membaca…"), gambar, video, mendekode RAW (foto sebelumnya bertahan dengan chip "Memuat…" sampai foto berikut siap, lalu foto baru fade-in di atasnya), preview tidak tersedia, semua tersortir (alert `success`), error (alert `destructive`), error fatal (ErrorBoundary), 404 ("Halaman tidak ditemukan"). Saat aplikasi dimuat: layar boot (mark NATA di atas bar progres linear indeterminate; salinan statis di `index.html` dengan `<style>` inline, dilanjutkan `BootSplash` sebagai `HydrateFallback`). Dialog, sheet, dan toast beranimasi masuk **dan** keluar.

### 14.5 Komponen UI in-house (`shared/components/ui`)

accordion, action-bar, badge, banner, button, canvas-toolbar, catalog-marks, color-picker, confirm-dialog, dialog, dropdown-menu, empty-state, input, kbd, panel-section, progress, scroll-area, segmented-control, select, selection-bar, selection-mark, shortcut-help, spinner, swatch-picker, swatch-radio, switch, tabs, tooltip (di atas primitif **Base UI**, `@base-ui/react`). Tombol: varian default (satu aksi utama per layar)/secondary/ghost/outline/destructive/link; ukuran default (h-8, sentuh h-11)/xs/sm/lg/icon/icon-xs/icon-sm/icon-lg; prop `loading` (spinner, `aria-busy`, klik diabaikan). `Dialog` memakai `<dialog>` native dengan `side="center" | "left" | "bottom"` (dipakai juga sebagai sheet). Mark: `shared/components/brand/NataMark` (ubin dengan satu sudut terbuka dan kepingan teal yang jatuh ke tempatnya) + `NataWordmark` ("nata" huruf kecil, outline kustom); kit dan aturan pakai di `brand/` (folder ini). Tanpa dependensi Radix/shadcn; primitif memakai Base UI.

### 14.6 Aksesibilitas

- Ada: `aria-label` pada tombol ikon dan folder, `alt` default nama file, ring fokus dua-tona, dua live region toast, landmark (`banner`, `navigation`, `main`, `complementary`), skip link, target 44 px di sentuh, `prefers-reduced-motion`, viewport yang mengizinkan zoom, operasi penuh dengan keyboard.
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
| `check:architecture` | `bun scripts/check-architecture.ts`            |
| `check:contrast`     | `bun scripts/check-contrast.ts` (kontras WCAG + guard literal warna) |
| `check:tokens`       | `bun scripts/check-tokens.ts` (literal token; baseline di `scripts/token-literals-baseline.json`) |
| `check`              | `lint` + `typecheck` + `check:architecture` + `check:contrast` + `check:tokens` + `test:guards` |
| `test`               | `bun test --parallel --timeout=15000 src mcp`    |
| `test:watch`         | `bun test --watch unit-test integration-test mcp/tests` |
| `test:unit`          | `bun test --parallel --timeout=15000 unit-test`  |
| `test:integration`   | `bun test --parallel --timeout=15000 integration-test` |
| `test:mcp`           | `bun test --parallel --timeout=15000 mcp/tests`  |
| `test:e2e`           | `playwright test`                                |
| `test:all`           | `bun run test && playwright test`                |
| `test:coverage`      | `bun test --parallel --timeout=15000 --coverage --coverage-reporter=lcov src mcp` |
| `check:coverage`     | `bun scripts/check-coverage.ts` (gerbang: tiap area tidak boleh turun dari `scripts/coverage-baseline.json`) |
| `test:guards`        | `bun test ./scripts/check-coverage.test.ts` (tes untuk skrip gerbang cakupan) |

### 15.2 Strategi pengujian

- Tes diletakkan di samping fitur: `src/**/tests/{unit-test,integration-test,e2e-test}/`.
- **`bun test`** (bun 1.4.5, `--parallel`, timeout 15 s; DOM dari happy-dom): `bunfig.toml` memuat tiga preload (`src/test/vite-syntax.ts` untuk `import.meta.glob`, `src/test/dom-setup.ts` yang memasang happy-dom, `src/test/setup.ts` untuk katalog i18n Inggris dan `cleanup`/`restoreAllMocks`); `pathIgnorePatterns` mengecualikan spec Playwright dan `design-system/`; tes tanpa DOM mengimpor `@/test/node-env` lebih dulu (tes `mcp/tests` memakai `../../src/test/node-env.ts`). `bun fmt` memakai opsi di `[fmt]` pada `bunfig.toml` (tanpa titik koma, lebar 115, tanda kutip ganda); file `*.md` dan `design-system/` tidak diformat. Pembantu ada di `src/test/` (`globals.ts`, `modules.ts`, `mock-module.ts`, `wait.ts`). Mock File System Access ada di `src/test/global-mocks/file-system.ts`.
- **Playwright:** project `chromium` (Desktop Chrome) untuk semua spec dan project `webkit` (iPhone 14) hanya untuk `*.webkit.spec.ts` (uji bahwa app menyatakan browser tak didukung dengan rapi; butuh `playwright install webkit`); `testDir: src`, `fullyParallel`; `webServer` menjalankan `bun run build && bun run preview --port ${E2E_PORT:-4175} --strictPort` (timeout 180 s); di CI `forbidOnly` dan `retries: 1`; trace dipertahankan saat gagal.
- **Cakupan saat ini:** `CHANGELOG.md` (`[Unreleased]`) mencatat 1.097 tes `bun test` (naik dari 413 pada Vitest); angka itu belum dihitung ulang di sini. Jumlah Playwright terakhir tercatat 84 lulus pada 2.8.x (belum dijalankan ulang).

| Jenis       | Lokasi                                                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit        | `src/**/tests/unit-test/`: mesin (`core/{ports,project,catalog,collections,db,files,folders,recent,media,session}`, termasuk `core/tests/integration-test/headless.test.ts`), adaptor (`app/{binding,platform,session}` dan `app/tests`: i18n, route-discovery, session-bound, navbar-layout, dst.), fitur (satu `tests/unit-test/<jenis>/` per modul di `features/*`), `shared` (components, lib, stores, lint) |
| Integration | `src/app/tests/integration-test/app-router.test.tsx`, `src/core/db/tests/integration-test/` (DB proyek, termasuk DB eksternal)                  |
| MCP         | `mcp/tests/` (bridge, confirm, contract, disk, node-folder, server, server-main, dst.)                                                                  |
| Guard       | `scripts/check-coverage.test.ts` (`bun run test:guards`)                                                                                                |
| E2E         | `src/**/tests/e2e-test/` (di modul fitur: `catalog` catalog, catalog-follow, filter; `editor` sorting-flow, large-folder, motion, ux-feedback; `folders` custom-color, folder-collections, folder-color, folder-safety; `mcp-bridge` mcp; `project` project-url, close-motion; `viewer` viewer-context; `welcome` recent-projects, welcome; app: navigation, pwa, webkit iOS) |

- **Coverage:** 100% baris di semua delapan area (`core`, `mcp`, `ui`, `app`, `feature-logic`, `hooks`, `shared-lib`, `stores`): `bun run test:coverage` menulis `coverage/lcov.info`, `bun run check:coverage` gagal bila sebuah area turun dari `scripts/coverage-baseline.json`. Yang tidak dihitung (`scripts/check-coverage.ts`): `src/app/main.tsx`, berkas tes dan `src/test/`, `*.d.ts`, barrel `index.ts`, dan modul tipe-saja (`*.type(s).ts`).
- **Gerbang statis:** `bun run check` (oxlint dengan aturan kustom `nata/*`, warning menggagalkan; typecheck `bun check --no-script -b` atas empat proyek TypeScript `app`, `node`, `mcp`, `core`; `check:architecture`; `check:contrast`; `check:tokens`; `test:guards`), `bun fmt --check` (`format:check`), `bun audit`.
- **Pemeriksaan manual** _(`TDD.md`)_: alur buka folder, Copy/Cut dengan tabrakan `_1` yang dipaksa, undo kedua mode, penolakan nama folder, jalur RAW, reset DB akibat korup/downgrade.

### 15.3 Definition of Done

`bun run lint` dan `bun run build` lulus; `bun audit` bersih (penuh dan `--prod`); privasi terjaga; input tetap zero-trust; header/CSP utuh; keselamatan data terjaga; kegagalan terkurung pada satu file; performa, aksesibilitas, responsif; maintainable; **dokumen diperbarui** (README, CHANGELOG, ARCHITECTURE, SECURITY, DEPLOYMENT sesuai relevansi). Kode, komentar, README, CHANGELOG berbahasa Inggris.

---

## 16. Tech stack dan dependensi

Versi dari `package.json` aktual (2.10.0). Satu toolchain, **bun** (`packageManager: bun@1.4.5`); `engines`: bun `>=1.4.5`, node `>=22.23.4`. Paket `nata-sort` v2.10.0, ESM, `private: true`.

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
| libraw-wasm                      | ^1.6.0   | Dekode RAW (WASM ≈ 1,3 MB)              |
| mediainfo.js                     | ^0.3.9   | Metadata video                          |
| lucide-react                     | ^1.82.0  | Ikon                                    |
| tailwind-merge, clsx, class-variance-authority | ^3.7.1 / ^2.1.1 / ^0.7.1 | Utilitas kelas |
| @fontsource-variable/inter       | ^5.3.0   | Font Inter Variable (self-hosted)       |
| lodash.debounce                  | ^4.0.8   | Debounce                                |

**Build, kualitas, test (dev):** vite ^8.4.0 (rolldown), @vitejs/plugin-react ^6.3.0, tailwindcss + @tailwindcss/vite ^4.3.5, vite-plugin-pwa ^2.0.0, typescript ~7.0.2, `bun test` + `@happy-dom/global-registrator` ^21.0.4 (menggantikan Vitest dan jsdom), @types/bun, @playwright/test ~1.65.1, @testing-library/react ^16.3.3 · user-event ^14.6.13 · jest-dom ^8.0.0, oxlint ~1.95.0 (ESLint sudah dihapus, 2026-11-28), `bun fmt` (menggantikan Prettier), zod ^4.6.7. **Server MCP (dev):** @modelcontextprotocol/sdk ~1.32.2, ws ^8.23.1; paket `dist/mcp` hasil build membundel semuanya kecuali `ws`, yang dideklarasikan sebagai satu-satunya dependensi runtime, dan meminta Node >= 24 (`scripts/build-mcp.ts`).

**Server:** tidak ada dependensi npm di runtime; nginx berasal dari image `nginxinc/nginx-unprivileged:alpine`.

**`package.json`:** `trustedDependencies: exifreader`; `overrides`: `@babel/core@<7.29.6 → >=7.29.6 <8`, `vite@<8.0.16 → >=8.0.16`, `brace-expansion@>=5.0.0 <5.0.6 → >=5.0.6`, `glob@>=9.0.0 <14.0.2 → >=14.0.2 <15`, `minimatch@>=7.0.0 <11.0.10 → >=11.0.10 <12`, `cross-spawn@<7.1.0 → >=7.1.0 <8`.

**Vite:** plugin react, tailwindcss, VitePWA, rute dev `/mcp` (`design-system/lib/mcp-dev-route.ts`, menyajikan paket yang sama dengan produksi), `preloadPages`, `classicScript` untuk `theme-init.js`; chunk terpisah untuk react, router, i18n; alias `@ → src`; `optimizeDeps.exclude: ["mediainfo.js"]`; dev server mengirim COOP `same-origin` dan COEP `require-corp`.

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
- **Menengah:** skema pintasan > 9 folder; preview HEIC bila ada dekoder in-browser yang layak.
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
| **[Unreleased]** | setelah 2.10.0    | **Mesin headless dan toolchain bun saja:** `src/core` (TypeScript murni tanpa React/DOM/i18n; pintu `@/core/{ports,project,media,session}`) menampung DB proyek, katalog bersama, file-ops, proyek terbaru, metadata, dan sesi sortir (`createSession`); `src/app` jadi adaptor (`useSessionFacade`, `SessionBound`, port browser di `app/platform`); `useFileSystem` (1.970 baris) dihapus. Server MCP tanpa tab memakai kode mesin yang sama lewat `FolderPort` Node (`mcp/node-folder.ts`). `bun test` (happy-dom) menggantikan Vitest/jsdom, `bun check` menggantikan `tsc`, `bun fmt` menggantikan Prettier; cakupan 100% semua area (`test:coverage`, `check:coverage`), 1.097 tes. Perbaikan: pesan gagal simpan warna folder; paket MCP kini mendeklarasikan `ws` |

Sumber riwayat rilis adalah `../CHANGELOG.md`; tabel ini meringkasnya (CHANGELOG tidak memuat 2.4 sampai 2.6). Skema DB tetap `"2.0"` sepanjang 2.0 → 2.10 dan `[Unreleased]`. Tag git `v2.8.1`/`v2.8.2`/`v2.8.3`/`v2.9.0`/`v2.10.0` belum ada di `.git/refs/tags` (tag terakhir: `v2.8.0`).

---

## 20. Risiko, keterbatasan, dan known issues

| #   | Item                                                                                                                                                    | Dampak / mitigasi saat ini                                                              | Tingkat   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | --------- |
| R1  | **Menghapus folder tujuan** (dengan dialog konfirmasi, tidak bisa di-undo) menghapus salinan NATA di dalamnya (mode Copy); file hasil Cut dikembalikan ke akar; isi lain membuat folder tetap ada _(sebelum 2.8.0: `removeEntry(recursive:true)` menghapus semuanya)_ | Salinan Copy hilang dari disk (aslinya tetap di akar); tetap bertentangan dengan "aksi destruktif harus bisa di-undo" | Sedang |
| R2  | DB korup / versi lebih lama diganti DB baru — sejak 2.8.0 file lama disalin ke `.nata-sort-db.unreadable-*.json`; DB versi lebih baru tidak ditimpa _(sebelumnya ditimpa tanpa backup)_ | Progres tetap dapat dipulihkan manual dari salinan                                       | Rendah    |
| R3  | Undo hanya untuk sesi berjalan (20 entri, memori)                                                                                                       | Setelah reload sortir lama tak bisa dibalik                                              | Sedang    |
| R4  | Sortir ulang foto yang sudah tersortir meninggalkan salinan lama                                                                                        | Duplikat di folder sebelumnya                                                            | Rendah    |
| R5  | Hanya Chromium; butuh secure context                                                                                                                    | Firefox/Safari tak bisa memakai app                                                      | Diterima  |
| R6  | HEIC/HEIF tidak bisa di-preview                                                                                                                         | Tetap bisa disortir                                                                      | Diterima  |
| R7  | Preview video bergantung codec browser/OS                                                                                                               | AVI/WMV/MKV/FLV bisa tidak terputar                                                      | Diterima  |
| R8  | WASM mediainfo tidak ter-emit saat build                                                                                                                | Metadata video default (durasi, codec kosong)                                            | Sedang    |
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
| 3   | Struktur sumber            | Path datar lama: `src/services/*`, `src/config/fileFormats.ts`, `src/stores/statusStore.ts`, `src/lib/safeName.ts`, `src/components/*` | `core/ app/ features/{sorter,media}/ (kini modul-modul di features/, lihat ARCHITECTURE.md §16) shared/` (fitur `help` sudah dihapus; logika dipindah ke `core/`), nama kebab-case (`project-db.service.ts`, `file-formats.ts`, `folder-name.ts`, …) | Peta file di bagian 11 dan 23 mengikuti layout mesin headless; file format kini di `src/core/media/helpers/file-formats.helpers.ts` (bukan lagi `features/media`). Dokumen lain (`ARCHITECTURE.md`, `DESIGN.md`, `PRD.md`) masih memuat path lama `features/sorter/{services,utils,hooks}`, `features/media/{config,services}`, dan `useFileSystem.ts` (dihapus) | Sinkronkan ke `src/core/...` |
| 4   | UI library                 | PRD/SPEC/PRINCIPLES/CHANGELOG: shadcn/Radix; TDD mencantumkan `radix-ui`, `shadcn`, `lodash.isempty`                           | Tidak ada paket `radix-ui`/`shadcn`/`lodash.isempty` di `package.json`; primitif in-house di atas Base UI (`@base-ui/react`)     | Selesai 2026-12-13: docs dikoreksi ke Base UI                          |
| 5   | i18n                       | Versi lama dokumen ini: "folder i18n tidak ada, string inline Indonesia"                                                      | OBSOLETE (2026-12-13): `src/shared/i18n` dihapus; string di `locales/{en,id}.json` per folder, didaftarkan `src/app/i18n`, opsi di `src/app/config/i18n.config.ts`; bahasa dipilih di Pengaturan > Tampilan | Selesai: dokumen disinkronkan                   |
| 6   | Pengujian                  | TDD §14: belum ada suite unit; E2E "masa depan"                                                                               | `bun test` (1.097 tes menurut `CHANGELOG.md`, cakupan baris 100% semua area), Playwright, `check:architecture`, `check:tokens`, `check:coverage` | Selesai 2026-12-13: TDD §14 diperbarui; angka tes terbaru ada di bagian 15 |
| 7   | Batch / filmstrip / grid / zoom / dialog pintasan | PRD: bulk filing = Could; PRD/SPEC tidak menyebut filmstrip, grid, loupe, `?`, shortcut grid                       | Semua sudah shipped (2.1.0/2.2.0)                                                                                  | Tambahkan ke PRD/SPEC; SPEC undo harus menyebut batch = 1 entri         |
| 8   | Toolchain                  | Docs lama: Node 22+, pnpm 9 (OBSOLETE; sempat `node:24-alpine` + pnpm `12.8.1`)                                                                          | `engines`: node `>=22.23.4`, bun `>=1.4.5`; Docker build bun-only                                                                     | OBSOLETE: pindah ke bun `>=1.4.5` (2026-12-03, dirilis di v2.8.1)          |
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

> Catatan lama "working tree mid-rename" (snapshot 2026-10-24): OBSOLETE; snapshot ini diambil dari branch `develop`, HEAD `ac4324b`, versi 2.10.0 (2026-12-17).

---

## 22. FAQ dan pertanyaan terbuka

### 22.1 FAQ (untuk support)

**Apakah foto saya diunggah?** Tidak. Semua diproses di browser. CSP mengunci koneksi keluar, dan server hanya menyajikan file aplikasi.

**Browser apa yang didukung?** Chrome, Edge, Opera versi terbaru. Firefox dan Safari tidak punya File System Access API.

**Di mana progres saya disimpan?** Di `.nata-sort-db.json` di dalam folder yang Anda buka. Hapus file itu untuk memulai dari awal.

**Saya memperbarui dan progres hilang?** Tidak perlu apa-apa: file lama (`nata-sort-db.json`, `nata-photo-db.json`, `photo-sorter-db.json`) dibaca otomatis dan disimpan ulang sebagai `.nata-sort-db.json`.

**Apakah file asli bisa tertimpa?** Tidak. Bila nama sama, ditambah `_1`, `_2`, …. Default adalah Copy.

**Bagaimana membatalkan sortir?** `Ctrl/Cmd+Z` (hingga 20 langkah, selama sesi belum di-reload).

**Mengapa tombol angka tidak bekerja?** Pastikan Anda di tampilan tunggal (bukan grid), fokus tidak di kolom input, dan folder dengan tombol itu ada. Folder ke-10 dan seterusnya tidak punya pintasan otomatis (bisa diatur manual).

**Mengapa foto HEIC tidak tampil?** Tidak ada dekoder HEIC in-browser; file tetap bisa disortir.

**Mengapa preview RAW lama atau buram?** Aplikasi mengambil JPEG tertanam terbesar; bila kecil (< 800 px) dan file ≤ 80 MB, dicoba dekode libraw (maks 20 detik). Sisanya memakai preview kecil.

**Apa yang terjadi bila saya menghapus folder tujuan?** Setelah konfirmasi, salinan yang dibuat NATA dihapus, file hasil Cut dikembalikan ke folder akar, dan folder dihapus bila kosong; bila ada file lain di dalamnya folder tetap ada. Tidak bisa dibatalkan.

**Bisakah saya memakainya offline?** Ya, setelah dimuat sekali sebagai PWA. Pemrosesan file selalu lokal.

**Apakah ada versi bahasa Inggris?** Ya. Pilih bahasa (EN/ID) di Pengaturan > Tampilan; pilihanmu diingat. Default Inggris.

**Mengapa metadata video kosong?** Keterbatasan diketahui: modul WASM mediainfo tidak ikut dibuild.

### 22.2 Pertanyaan terbuka untuk Product Owner

1. Apakah penghapusan folder tujuan (kini hanya membersihkan file NATA, dengan konfirmasi) perlu diganti perilaku "lepas dari daftar"? (R1)
2. Bagaimana semantik undo batch relatif terhadap batas 20 entri bila batch sangat besar?
3. Apakah ada skema untuk > 9 tujuan (mis. `Shift+angka`, palet perintah)?
4. Apa kebijakan HEIC bila dekoder in-browser yang layak muncul?
5. Apakah redo, scan rekursif, atau tagging benar-benar diinginkan, atau tetap non-goal?
6. Bagaimana metrik dikumpulkan tanpa telemetri (siapa, kapan, dengan protokol apa)?
7. Apakah ada bahasa tambahan di luar EN/ID? (Format tanggal sudah mengikuti bahasa UI sejak 2.8.2.)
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

### 23.2 Peta sumber di repositori

| Topik                                   | Lokasi                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------- |
| Identitas dan konfigurasi app           | `src/shared/lib/app-config.ts`, `package.json`                                              |
| Rute dan layout                         | `src/app/routes/*`, `src/app/layouts/*`, `src/features/*/routes.ts`                          |
| Sesi sortir (state, scan, undo, aksi, event) | `src/core/session/services/session.service.ts` (`createSession`), pintu `src/core/session/index.ts`; pengikat React `src/app/binding/useSessionFacade.ts`, `src/app/routes/{SessionLayout,session-context,with-session}.tsx` |
| Port dan adaptor platform               | `src/core/ports/*` (kontrak), `src/app/platform/*` (port browser), `src/app/session/{install,notices}.ts`, `mcp/node-folder.ts` (port Node) |
| Zoom/pan                                | `src/features/viewer/hooks/useZoomPan.ts`                                                   |
| Halaman dan komponen sortir             | `src/features/project/pages/ProjectPage.tsx`, `src/features/{editor,viewer,gallery,catalog,folders,inspector}/components/*`              |
| DB proyek                               | `src/core/db/stores/project-db.store.ts` (baca/tulis), `src/core/db/helpers/project-db.helpers.ts` (pembaca DB RONA/KALA) |
| Operasi file / validasi nama dan pintasan folder | `src/core/files/services/file-ops.service.ts`, `src/core/folders/{folder-name,shortcut}.ts` |
| Format, metadata, dekoder RAW           | `src/core/media/helpers/file-formats.helpers.ts`, `src/core/media/services/metadata.service.ts`, `src/app/platform/raw-decoder.ts`; pemformat tampilan `src/features/media/helpers/metadata-format.helpers.ts` |
| Dialog Pengaturan (Tentang, Tampilan, Pintasan, MCP, Changelog) | `src/features/settings/components/{SettingsDialog,SettingsPanel,AboutTab,AppearanceTab,McpTab}.tsx`, `src/features/suite-workflow/components/SuiteWorkflowDialog.tsx` |
| Katalog bersama dan koleksi folder      | `src/core/catalog/services/catalog.service.ts`, `src/core/catalog/`, `src/core/collections/stores/collections.store.ts`, `src/core/project/services/audit.service.ts`, `src/shared/lib/catalog-marks.ts` |
| Server MCP dan jembatan tab             | `mcp/` (`server.ts`, `bridge.ts`, `tools/`, `disk.ts`, `node-folder.ts`), `src/features/mcp-bridge/`, `scripts/build-mcp.ts` |
| String UI (i18n)                        | `locales/{en,id}.json` per folder, `src/app/i18n/index.ts`, `src/app/config/i18n.config.ts` |
| Toast                                   | `src/shared/stores/status.store.ts`                                                         |
| Tema dan token                          | `src/shared/components/theme-provider.tsx`, `src/app/styles/{tokens,globals}.css`, `src/app/theme-init.ts`, `scripts/check-contrast.ts` |
| Mark dan ikon                           | `src/shared/components/brand/NataMark.tsx`, `public/{favicon.svg,icon.png,pwa-192x192.png,pwa-512x512.png,pwa-maskable-512x512.png}`, kit `brand/` (di folder ini) |
| Spesifikasi desain visual               | [`UI-Design.md`](UI-Design.md)                                                               |
| Server statis dan header                | `Dockerfile` (konfigurasi nginx), `firebase.json`                                           |
| Build dan PWA                           | `vite.config.ts`                                                                            |
| Container                               | `Dockerfile`, `docker-compose.yml`                                                          |
| Penegak arsitektur, lint, dan cakupan   | `scripts/check-architecture.ts`, `scripts/check-tokens.ts`, `scripts/check-coverage.ts` (+ `coverage-baseline.json`), `.oxlintrc.json`, `oxlint/plugin.ts`, `tsconfig.{app,core,node,mcp}.json` |
| Tes                                     | `src/**/tests/{unit-test,integration-test,e2e-test}/`, `mcp/tests/`, `bunfig.toml`, `playwright.config.ts`, `src/test/` |
| Dokumen                                 | [`../README.md`](../README.md), [`../CHANGELOG.md`](../CHANGELOG.md), [`../CONTRIBUTING.md`](../CONTRIBUTING.md); di folder ini: [`PRD.md`](PRD.md) (produk), [`SPEC.md`](SPEC.md) (spesifikasi), [`PRINCIPLES.md`](PRINCIPLES.md) (prinsip), [`ARCHITECTURE.md`](ARCHITECTURE.md), [`DESIGN.md`](DESIGN.md) (desain perangkat lunak/ADR), [`UI-Design.md`](UI-Design.md) (desain visual), [`SECURITY.md`](SECURITY.md), [`DEPLOYMENT.md`](DEPLOYMENT.md), [`TDD.md`](TDD.md) |
| Peta kode otomatis                      | `graphify-out/GRAPH_REPORT.md` (angka node/edge berubah tiap `graphify update`; angka 2026-12-13 sudah usang) |

---

_Akhir dokumen. Perbarui berkas ini setiap kali ada perubahan perilaku produk, batas/konstanta, format, atau deployment — dan perbarui [Bagian 21](#21-ketidakkonsistenan-dokumen-vs-kode) saat ketidakkonsistenan diselesaikan._
