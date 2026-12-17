Satu sistem visual untuk tiga web app yang dipakai berurutan pada satu folder project: **NATA** menyortir (nata.frama.my.id), **RONA** mengedit foto (rona.frama.my.id), **KALA** mengedit video (kala.frama.my.id). Siapa pun yang pindah dari satu app ke app lain harus langsung mengenali tempatnya: permukaan, ukuran, kontrol, dan bahasa sama; hanya warna aksen yang berubah, mengikuti logo app.

Status: v0.4, disetujui 2026-11-14. Panduan ini adalah acuan, bukan kode yang diimpor app; komponen dibuat sendiri oleh tiap app mengikuti panduan (migrasi E1-5 NATA, E1-6 RONA, E1-7 KALA di Notion hub creative-suite). Semua token, komponen, varian, dan props bisa dilihat di Storybook: dari `design-system/` root workspace jalankan `pnpm storybook`, lalu buka http://127.0.0.1:6006. Sumber ada di `design-system/` root workspace (TypeScript); salinan di tiap repo diperbarui dengan `pnpm sync` dan tidak diedit langsung.

## Aturan utama: tampilan ikut panduan, fitur app tetap

- Panduan ini mengatur **tampilan** (ukuran, warna, spasi, tipografi, gaya kontrol). Bila tampilan app belum sesuai, tampilannya yang diperbaiki.
- **Fitur app yang sudah ada sebelum atau sekarang tidak diubah, diganti, dihapus, atau disembunyikan**: tombol, menu, pengaturan, pintasan, teks status, alur, dan tempatnya tetap. Pola baru dari panduan boleh **ditambahkan** sebagai jalan kedua, tidak menggantikan yang lama.
- Bila panduan belum memuat fitur yang ada di app, fitur itu ditambahkan ke panduan (lewat planner), bukan dihapus dari app. Bila README komponen tampak bertentangan dengan fitur yang ada, aturan ini yang berlaku.

## Ide: bingkai dan potongan

Ketiga logo dibuat dari aturan yang sama: bingkai persegi bersudut lembut dengan satu sudut terbuka, dan satu potongan berwarna di sudut itu. Bingkai adalah materi user (foto, video) yang tidak diubah. Potongan adalah yang dikerjakan app: titik ember RONA, kotak teal NATA, playhead biru KALA.

UI mengikuti aturan yang sama:

- **Materi user tenang.** Kanvas memakai `canvas` abu netral. Tanpa gradient, glow, blur, atau bayangan di panel.
- **Aksen hanya di tempat app bertindak.** `--accent` untuk satu aksi utama per layar, item terpilih, posisi sekarang (foto aktif, playhead), dan progres. Tidak untuk judul, ikon biasa, atau dekorasi.
- **Pilihan ditandai potongan.** Item terpilih mendapat garis 2px `--accent-strong` dan `SelectionMark` di sudut kanan atas, berbentuk potongan logo app. Ini satu-satunya elemen khas suite; jangan tambahkan ornamen lain.

## Aksen: bawaan dari logo, bisa dipilih

Pasang `data-app="nata"`, `"rona"`, atau `"kala"` di `<html>`: itu identitas app (bentuk SelectionMark dan aksen bawaan). User bisa memilih aksen lain di Pengaturan, dan pilihannya dipasang sebagai `data-accent` di `<html>`. Pilihannya hanya tiga warna logo suite: teal NATA, ember RONA, biru KALA. Bawaan setiap app adalah warna logonya sendiri.

| Variabel | Pakai untuk | Sumber |
|---|---|---|
| `--accent` | SelectionMark, progres, playhead, titik identitas | `nata-accent`, `rona-accent`, `kala-accent` (warna logo persis) |
| `--accent-fill` | Isian tombol flat dan elevated warna accent, switch aktif (checkbox memakai `fg`, netral) | `nata-fill` #0e8376, `rona-fill` #cb4936, `kala-fill` #3472d8 |
| `--on-accent` | Teks dan ikon di atas `--accent-fill` | `on-*-fill`, putih di ketiga app (4.6:1) |
| `--accent-strong` | Aksen sebagai teks, ikon, garis tab aktif, garis pilihan | `*-accent-strong` (lolos 4.5:1 di kedua tema) |
| `--accent-soft` | Latar baris atau chip terpilih | `*-accent-soft` |
| `--accent-on-soft` | Teks dan ikon di atas `--accent-soft` (chip, baris terpilih, tombol tonal). Jangan pakai `--accent-strong` di sana: di tema terang hanya 4.0 sampai 4.3:1 | `color-mix(in srgb, var(--accent-strong) 75%, var(--fg))`, minimum 4.6:1 di soft dan saat hover, dua tema, tiga aksen |

Tombol berisi warna accent (flat, elevated) di ketiga app bertuliskan putih. Warna logo asli terlalu terang untuk teks putih (ember 3.7:1, teal 2.5:1, biru 3.7:1), jadi isian tombol memakai versi yang lebih gelap dengan rona yang sama. Ketiga isian punya kecerahan yang hampir sama, sehingga tombol terasa setara di tiga app. Warna logo asli tetap dipakai untuk logo, SelectionMark, progres, dan playhead.

## Warna dasar

- Latar app `bg`; panel, top bar, status bar `surface-1`; kontrol, menu, dialog `surface-2`; hover dan trek `surface-3`.
- Teks `fg` di semua permukaan; teks pendukung dan placeholder `fg-muted`; nomor versi dan keterangan kecil `fg-subtle` (bukan di `surface-3`).
- Preview dan player video KALA memakai `stage` hitam murni di kedua tema; foto memakai `canvas` abu.
- Garis panel `border`; tepi kontrol input `border-strong`.
- Status `success`, `warning`, `danger` selalu disertai ikon dan kata. `danger` untuk teks dan ikon error; tombol hapus memakai isian `danger-fill` (crimson #c62a3a, teks putih 5.5:1), rona yang sengaja berbeda dari ember RONA.
- Label katalog memakai `label-red`, `label-yellow`, `label-green`, `label-blue`, `label-purple` sebagai titik, tidak sebagai teks; warna custom (`#rrggbb`) dipilih lewat ColorPicker dan juga tampil sebagai titik. Palet folder NATA: `folder-1` sampai `folder-7` dan satu sel custom (`folder-8` hanya milik project lama).
- Netral sengaja abu tanpa rona warna: app ini menilai warna foto dan video, jadi permukaan tidak boleh memberi bias.

## Tipografi

- Satu keluarga: Inter Variable dengan `cv11` (a satu tingkat, cocok dengan wordmark). Angka tabular di nilai, ukuran file, timecode, dan hitungan.
- Teks dasar `body` 14px di ketiga app. `display` hanya di Launcher; `heading` untuk judul halaman; `title` untuk dialog dan empty state; `body-strong` untuk label kontrol dan judul bagian panel; `meta` untuk metadata dan nilai; `caption` 12px adalah ukuran terkecil.
- Jangan pakai label uppercase dengan huruf renggang. Judul bagian ditulis `body-strong` sentence case.

## Ukuran, jarak, bentuk

- Tinggi kontrol: `control-sm` 32px (tombol small, item menu, chip, toolbar panel), `control` 40px (default tombol, input, select, segmented, tab), `control-lg` 48px (tombol large), `control-touch` 44px minimum saat pointer kasar. Padding kiri-kanan tombol 12/16/24px mengikuti ukurannya. Top bar `topbar` 48px, status bar `statusbar` 24px.
- Jarak dari `space-1` sampai `space-8` (basis 4px).
- Radius: `radius-xs` 4px untuk checkbox dan elemen 16px ke bawah, `radius-md` untuk kontrol, `radius-lg` untuk popover, menu, dialog, thumbnail grid, `radius-sm` untuk kbd dan chip kecil, `radius-xl` untuk sheet, `radius-full` untuk badge.
- Bayangan hanya untuk lapisan yang melayang: `shadow-e1` (menu, tooltip, toast), `shadow-e2` (dialog, sheet).
- Urutan lapisan memakai `z-base` sampai `z-toast`, bukan angka bebas.

## Gerak

Motion menjawab aksi user: membuka, menutup, menekan, memindahkan. Sebelum menambah animasi, tanya dua hal: seberapa sering ini terjadi, dan apa gunanya.

| Frekuensi | Aturan | Contoh |
|---|---|---|
| Ratusan kali sehari, atau lewat pintasan keyboard | Tanpa animasi | Sortir 1 sampai 9, rating 0 sampai 5, pindah foto dengan panah, split clip, pilih thumbnail |
| Puluhan kali sehari | Sangat singkat atau tidak sama sekali | Hover, tekan tombol, ganti tab |
| Sesekali | Animasi standar | Menu, tooltip, dialog, sheet, toast |

- Hanya `transform` dan `opacity` (plus `clip-path` bila perlu). Jangan menganimasikan `width`, `height`, `top`, `left`, `margin`, atau `padding`; progres memakai `scaleX`, indikator tab memakai `translateX` + `scaleX`. Jangan `transition: all`.
- Kurva: `ease-out` untuk masuk dan keluar, `ease-in-out` untuk gerak di layar, `ease-sheet` untuk sheet. Tidak ada `ease-in` di UI.
- Durasi: `dur-fast` 120ms (tekan, toggle, tooltip), `dur-base` 180ms (menu, tab), `dur-slow` 280ms (dialog, sheet, toast). UI di bawah 300ms.
- Tidak muncul dari nol: mulai dari `scale(0.95)` sampai `scale(0.97)` + `opacity: 0`. Popover dan menu tumbuh dari pemicunya (`transform-origin`); dialog dari tengah.
- Keluar lewat jalur yang sama dengan masuk. Elemen yang bisa dipicu cepat berturut-turut (toast, toggle) memakai transition, bukan keyframes.
- Animasi masuk hanya dua, sama di tiga app: Launcher saat app dibuka (naik 8px + fade 360ms, jeda 60ms, potongan logo masuk ke sudut target) dan panel workspace saat project dibuka (geser 8px dari sisinya + fade 280ms). Keluar: Launcher 200ms fade + scale 0.98, workspace 200ms fade. Tidak ada stagger lain di layar kerja.
- Pengecualian: animasi sampel di kala-video (tile efek teks dan transisi yang berputar) dipertahankan atas keputusan user.

### Kurangi animasi (di level app)

- Switch **Kurangi animasi** ada di Pengaturan > Tampilan setiap app, bawaan mati. Pengaturan reduce motion perangkat (`prefers-reduced-motion`) tidak dipakai sebagai pemicu.
- Pengecualian yang dipertahankan: RONA juga mengikuti `prefers-reduced-motion` perangkat (fitur RONA yang sudah ada); switch RONA hanya bisa menambah, tidak mematikan pengaturan perangkat. NATA dan KALA hanya memakai switch.
- Menyala berarti `data-reduce-motion="true"` di `<html>`, dan `--motion` menjadi 0. Semua gerak geser dan skala dikalikan `--motion`, jadi berhenti; fade opacity tetap berjalan agar perubahan tetap terbaca. Skeleton berhenti berdenyut.

## Fokus dan sentuh

- Cincin fokus dua lapis: 2px `focus-inner` lalu 2px `focus-outer`. Sama di semua elemen, terbaca di atas aksen dan di kedua tema.
- Di pointer kasar semua target minimal 44px.

## Mobile terasa native

Baseline yang wajib ada di ketiga app:

- Meta viewport `width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content`. Jangan pernah `user-scalable=no` atau `maximum-scale=1`.
- `-webkit-tap-highlight-color: transparent` dan `-webkit-text-size-adjust: 100%` di `html`.
- Semua `:hover` di dalam `@media (hover: hover) and (pointer: fine)`; umpan balik sentuh lewat `:active`. Di Tailwind v4, bila varian `hover` ingin ikut menuntut pointer halus, tulis dalam bentuk blok: `@custom-variant hover { @media (hover: hover) and (pointer: fine) { &:hover { @slot; } } }`. Bentuk satu baris `@custom-variant hover (@media ... { &:hover })` lolos build tapi menghapus semua aturan `hover:` dari CSS; periksa CSS hasil build setelah mengubahnya. Varian arbitrer juga perlu diperhatikan: `[&>a:hover]:bg-x` tidak ikut dijaga media query; tulis `[&>a]:hover:bg-x`.
- Tombol, tab, chip, dan item: `touch-action: manipulation` dan `user-select: none`. Teks konten tetap bisa dipilih.
- Input, textarea, select 16px saat `pointer: coarse` agar iOS tidak zoom.
- Kerangka app `100dvh`, bukan `100vh`. `overscroll-behavior: none` di `html, body`; panel dan isi sheet `overscroll-behavior: contain`.
- Top bar, sheet, toast, dan bilah bawah memakai `env(safe-area-inset-*)`. Nilai inset baru terlihat saat app dipasang sebagai PWA (mode standalone); di tab browser biasa nilainya 0, jadi uji safe-area dari app yang terpasang.
- Permukaan geser: slider dan filmstrip horizontal `touch-action: pan-y`; pegangan sheet `touch-action: none`.
- `<meta name="theme-color">` diperbarui oleh skrip app setiap tema berganti (tema dipilih di app, bukan mengikuti OS), dengan warna `surface-1` tema aktif.
- Diuji di perangkat asli. Emulasi browser tidak menampilkan hover lengket, tap delay, safe area, atau keyboard.

## Bahasa

- Sentence case di semua teks, termasuk bahasa Inggris ("Import photos", "Choose photo folder", bukan Title Case). Bahasa Indonesia memakai "kamu", bukan "Anda".
- Nama aksi sama di tiga app: "Buka folder", "Ekspor", "Urungkan", "Hapus", "Pindahkan". Toast memakai kata yang sama ("12 foto dipindahkan").
- Tombol menyebut hasilnya: "Ekspor 24 foto", "Hapus 36 foto". Tanpa panah di label.
- Error menyebut apa yang terjadi dan langkah berikutnya. Tanpa minta maaf, tanpa emoji.
- Jangan memakai titik tengah sebagai pemisah metadata; tulis dengan koma ("Dibuka 2 jam lalu, 1.284 file").
- Contoh dari app: "File aslimu tidak diubah." "3 file tidak ditemukan. Metadata tetap tersimpan." "Folder dan 36 foto di dalamnya dihapus dari disk. Ini tidak bisa diurungkan."

## Ikon

- lucide-react di ketiga app, stroke 1.75. Ukuran 16px di dalam kontrol, 20px di toolbar, 40px di empty state.
- Jangan pakai ikon sparkles untuk fitur AI; sebut fungsinya ("Tingkatkan otomatis") dengan ikon fungsinya.
- Ikon di preview sistem ini digambar ulang dalam gaya lucide untuk demonstrasi; app memakai paket lucide-react aslinya.

## Logo

- Pakai `SuiteMark` atau file di grup Logos. Bingkai memakai `frame` (`brand-ink` di terang, `brand-paper` di gelap); potongan selalu warna logo persis, tidak ikut pilihan aksen.
- Jangan beri bayangan, gradient, garis luar, atau putar logo. Jangan tulis nama app dengan font lain sebagai pengganti wordmark.
- Paper satu nilai untuk tiga app: `brand-paper` #f4f4f5.

## Pindah antar app

- Tiap app di origin sendiri, jadi izin folder, IndexedDB, dan localStorage tidak terbawa. Tidak ada tombol pindah app; user membuka app lain sendiri dan memilih folder project yang sama, lalu rating, label, flag, dan koleksi terbaca dari `.creative-suite.json`.
- Logo ketiga app ada di dalam bundle tiap app (SVG inline di `SuiteMark`). Jangan memuat logo, font, atau apa pun dari domain app lain, dan jangan membuat tautan atau prefetch ke sana: app tidak boleh membuat request ke origin lain sebelum user mengklik.
- Tema, aksen, bahasa, dan Kurangi animasi disimpan per app. Tema bawaan Gelap; pilihan hanya Gelap dan Terang. Atribut `data-theme="dark|light"`, `data-accent`, dan `data-reduce-motion` dipasang di `<html>` sebelum paint, lewat skrip yang lolos CSP app itu: file dari origin sendiri (mis. `/boot-prefs.js`) atau skrip inline ber-hash. Varian `dark:` Tailwind diarahkan ke atribut ini dengan `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));`, bukan ke kelas `.dark`.
- Mobile: Chrome Android punya pemilih folder (diuji 2026-11-29), jadi folder yang sama bisa dipakai ketiga app di HP. Project OPFS ("Proyek baru" RONA/KALA) hanya terlihat oleh app itu. **iOS Safari** tidak punya pemilih folder: RONA dan KALA hanya memakai project OPFS (tanpa katalog bersama antar app), NATA menampilkan pesan bahwa browser ini tidak didukung. "Buka folder" tampil berdasarkan deteksi fitur, bukan jenis perangkat.
- Pintasan katalog sama di tiga app: Shift+1 sampai 5 rating (tekan lagi untuk melepas, Shift+0 kosongkan), Shift+6 sampai 9 label merah, kuning, hijau, biru (tekan lagi untuk melepas), P Dipilih dan X Ditolak (tekan lagi untuk melepas). Angka dicocokkan lewat `KeyboardEvent.code`. Aktif saat item media dipilih.

## Alur kerja suite (dialog, dibuka dari Pengaturan > Tentang)

Item **Alur kerja suite** | "Alur kerja suite" (EN "Suite workflow") di menu Bantuan tiga app membuka Dialog (lebar 480 px, sheet di HP) dengan judul "Suite workflow" | "Alur kerja suite", satu kalimat pembuka, lalu 4 langkah bernomor (ListRow tanpa aksi, nomor dalam lingkaran 24 px `surface-3`):
1. **NATA — Sort**: "Open the shoot folder and sort photos and videos into folders; rate, label and flag them." | "Buka folder pemotretan, sortir foto dan video ke folder; beri rating, label, dan penanda."
2. **RONA — Edit**: "Open the same folder; every photo and NATA's folders are already there. Edit and export next to the originals." | "Buka folder yang sama; semua foto dan folder NATA sudah ada. Edit lalu ekspor di samping aslinya."
3. **KALA — Video**: "Open the same folder; folders become bins with their marks. Build the timeline and export." | "Buka folder yang sama; folder menjadi bin beserta tandanya. Susun timeline lalu ekspor."
4. **Claude Code (optional)**: "Let Claude sort, edit and export through Settings > MCP on a computer." | "Biarkan Claude menyortir, mengedit, dan mengekspor lewat Pengaturan > MCP di komputer."

- Kalimat pembuka: "Three apps, one project folder. Ratings, labels, flags and collections travel with the folder." | "Tiga app, satu folder project. Rating, label, penanda, dan koleksi ikut bersama folder."
- Tiap langkah: baris dengan padding 12 × 8 px, jarak antar langkah 4 px; lingkaran nomor di kiri, judul di baris pertama dan isi di bawahnya, Badge di ujung kanan (sama di NATA dan RONA, keputusan user 2026-12-14). Langkah app yang sedang dipakai memakai Badge `accent` "You are here" | "Kamu di sini" di kanan. Nomor langkah 1–3 (12 px 500) ada di lingkaran 24 px **terisi** warna logo app itu (`fill-teal` NATA, `fill-ember` RONA, `fill-blue` KALA) dengan angka putih; langkah 4 lingkaran `surface-3` dengan angka `fg`. Judul langkah 14 px 500, isi 14 px `fg-muted`; teks tidak diberi warna app.
- Penutup: tombol **"Close" | "Tutup"** (Button `text`, kanan bawah) wajib ada; ikon `x` di kepala mengikuti kebiasaan Dialog app itu (boleh ada atau tidak). Escape menutup. Tanpa tombol lain. **Keputusan user 2026-12-14:** nama app NATA dan RONA di judul langkah adalah tautan ke web app-nya (`https://nata.frama.my.id`, `https://rona.frama.my.id`, tab baru, `rel="noopener noreferrer"`, warna teks tetap, garis bawah saat hover/fokus); langkah KALA diberi Badge netral "Coming soon" | "Segera hadir" di kanan, tanpa tautan sampai KALA rilis. Isi sama di tiga app; item juga ada di HP (sheet).

## Versi dan rilis

- **SemVer per app.** Tiap app punya versinya sendiri di `package.json` (tampil di Tentang) dan `CHANGELOG.md` (Keep a Changelog, `[Unreleased]` di atas). Tag git `vX.Y.Z` per repo, dibuat saat rilis.
- **Mayor** naik bila app tidak bisa lagi membuka project lama, atau format file bersama berubah tidak kompatibel; **minor** untuk fitur; **patch** untuk perbaikan.
- **Matriks kompatibilitas** (kontrak bersama, berubah hanya lewat panduan ini):

| Kontrak | Versi | Sumber |
| --- | --- | --- |
| Katalog `.creative-suite.json` | `schemaVersion` 2 (label hex; app v1 membukanya read-only) | `foundations/Katalog.mdx`, `lib/catalog-schema.ts` |
| Bridge MCP | protokol 1 | `foundations/Mcp.mdx`, `lib/mcp-bridge.ts` |
| DB NATA (baca lintas app) | `version` "2.0" | `foundations/ProjectDb.mdx` |
| DB RONA (baca lintas app) | `schemaVersion` 2 | `foundations/ProjectDb.mdx` |
| DB KALA (baca lintas app) | `schemaVersion` 5 | `foundations/ProjectDb.mdx` |

- **Rilis terkoordinasi:** tiap app menaikkan versinya sendiri (tidak harus sama), lalu satu entri "Changelog suite <tanggal>" di Notion hub mencatat versi ketiga app dan versi kontrak di atas. Perubahan kontrak selalu dirilis di ketiga app pada rilis suite yang sama.
- **Sebelum rilis:** `pnpm check` dan test tiap app, `suite-e2e` (alur penuh lintas app), `pnpm catalog`, `pnpm project-db`, `pnpm mcp-bridge`, `pnpm suite-fixture` di panduan ini. Tidak ada CI: "CI" = perintah ini dijalankan lokal lewat `scripts/fulltest.sh`.

## Komponen

Primitif dipakai di mana saja dan tidak tahu konteks app: Button (termasuk mode ikon bulat), Input, NumberField, Checkbox, Switch, SegmentedControl, Tabs, Slider, Select, Menu, Tooltip, Dialog, Toast, Badge, Kbd, Progress, Spinner, Skeleton, SelectionMark. Tidak ada paket bersama: tiap app membangun primitifnya sendiri mengikuti panduan ini, disarankan di atas `@base-ui/react`.

Non-primitif adalah susunan khas suite: SuiteMark, TopBar, StatusBar, AppShell, Launcher, MediaThumbnail, CatalogMarks, FilterBar, MetadataPanel, EmptyState, Banner, ConfirmDialog, ShortcutHelp, SettingsDialog.

Tetap per app (memakai token yang sama, tidak masuk paket bersama): viewer dan panel edit RONA, timeline, curves, scopes KALA, tampilan sortir NATA.

## Salinan token di app
Tiap app memegang salinan token (`tokens.css` milik app, superset dengan token khusus app). Nilai token yang juga ada di `design-system/tokens.json` harus identik; perubahan dimulai di design system lalu disalin ke app. App tidak mengimpor `design-system/tokens.css` langsung.

## Kontrak data lintas app
Kontrak data ditulis di panduan ini (tipe, JSON Schema, implementasi acuan, fixture), tidak sebagai paket bersama; tiap app mengimplementasikan dan menjalankan fixture yang sama. Katalog bersama: `foundations/Katalog.mdx` (`pnpm catalog`). Baca DB app lain, hanya baca: `foundations/ProjectDb.mdx` (`pnpm project-db`). Bridge MCP: `foundations/Mcp.mdx` (`pnpm mcp-bridge`). Contoh folder project bersama untuk tes kontrak di tiga app: `lib/suite-fixture/` (`pnpm suite-fixture`).
