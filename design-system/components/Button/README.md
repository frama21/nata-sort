# Button

Satu komponen tombol untuk semua aksi: enam varian, tiga warna, tiga ukuran, mode ikon bulat, block, ikon di kiri atau kanan, dan loader.

## Varian
Varian mengatur bentuk; warna diatur terpisah lewat `color`.
- **elevated**: isian penuh plus bayangan `shadow-e1`. Untuk aksi yang mengambang di atas kanvas atau media (tombol di atas foto, aksi di sheet).
- **flat**: isian penuh tanpa bayangan. Aksi utama di permukaan biasa. `color="accent"` hanya satu per layar (Buka folder, Ekspor, Pindahkan).
- **tonal**: latar lembut `*-soft`, teks berwarna. Aksi kedua yang tetap perlu menonjol (Ekspor di panel, Tambah folder).
- **outlined** (default): garis tepi, latar transparan. Aksi pendamping (Batal, Pilih file lain).
- **text**: tanpa latar dan garis; latar muncul saat hover atau ditekan. Toolbar, baris padat, aksi di toast dan dialog.
- **plain**: tanpa latar sama sekali, juga saat hover (garis bawah sebagai umpan balik). Aksi kecil di dalam teks atau metadata.

## Warna
- `neutral` (default): isian `fg` 16% di atas `surface-1` (tonal 8%), teks `fg`, garis `border-strong`.
- `accent`: isian `--accent-fill` dengan teks putih `--on-accent` (4.6:1). Untuk tonal, outlined, text, dan plain, teks memakai `--accent-on-soft` (`color-mix(in srgb, var(--accent-strong) 75%, var(--fg))`), lolos 4.6:1 di surface, soft, dan saat hover di dua tema dan tiga aksen. Garis outlined memakai `--accent` (warna logo).
- `danger`: isian `danger-fill` teks putih. Hanya untuk aksi yang menghapus file atau folder, selalu dengan kata kerja dan ikon tempat sampah: crimson dan ember RONA hanya berbeda 1.5:1, jadi jangan mengandalkan warna.

## Ukuran
| size | tinggi | padding kiri-kanan | jarak ikon | teks | ikon |
|---|---|---|---|---|---|
| small | `control-sm` 32px | 12px | 6px | 13px | 16px |
| regular (default) | `control` 40px | 16px | 8px | 14px | 16px |
| large | `control-lg` 48px | 24px | 8px | 16px | 20px |

Di pointer kasar semua ukuran naik ke minimal 44px.

Implementasi `icon` di app boleh memakai boolean dengan ikon sebagai children (mis. lucide) selama `label` tetap jadi `aria-label` dan tooltip; DOM dan perilakunya sama.

## Kepadatan
Di panel kerja padat (panel Develop RONA, inspector KALA) semua kontrol memakai ukuran small 32px: tombol, input, select, segmented, dan field. Regular 40px dipakai di dialog, Launcher, Pengaturan, dan sheet. Slider dan field di panel tidak boleh lebih pendek dari 32px di pointer halus dan tetap 44px di pointer kasar. Input, select, segmented, dan tab memakai tinggi yang sama dengan tombol regular agar sejajar dalam satu baris. Jarak antar tombol dalam satu baris 12px (`space-3`), antar baris 16px.

## Mode
- **Ikon bulat** (`icon`): ikon saja, lingkaran (`radius-full`), lebar sama dengan tinggi. `label` wajib; dipakai sebagai `aria-label` dan tooltip. Untuk top bar dan toolbar pakai `variant="text"` `size="small"`.
- **Block** (`block`): selebar wadah. Untuk aksi utama di sheet, dialog di HP, dan Launcher.
- **Prepend / append** (`prependIcon`, `appendIcon`): ikon di kiri atau kanan teks. Prepend untuk ikon aksi (unduh, folder, tempat sampah); append hanya untuk penunjuk arah atau menu (chevron).
- **Loader** (`loading`): isi disembunyikan tapi lebar tombol tetap, spinner di tengah memakai warna teks tombol. Tombol nonaktif dan `aria-busy="true"`, tidak meredup.

## Props
`variant`, `color`, `size`, `icon`, `label`, `prependIcon`, `appendIcon`, `block`, `loading`, `disabled`, `onClick`.

## Hover dan tekan
- Hover hanya di pointer halus. elevated dan flat: latar digelapkan `color-mix(in srgb, var(--b-fill) 92%, black)`, teks tetap. tonal, outlined, text: lapisan `fg` 6%. Jangan pakai `filter: brightness()` karena ikut meredupkan teks.
- Tekan: `scale(0.97)` pada `:active`, `dur-fast` `ease-out`, umpan balik saat jari menyentuh. Kurangi animasi: tanpa skala.

## Aturan
- Label adalah kata kerja yang menyebut hasilnya, sentence case, tanpa panah: "Ekspor 24 foto", bukan "Submit".
- Nama aksi sama di tiga app: "Buka folder", "Ekspor", "Urungkan", "Hapus".
- Jangan pakai dua tombol `flat` accent berdampingan; pasangannya outlined atau text.
- Pemetaan dari panduan lama: primary = `flat` accent, secondary = `outlined`, ghost = `text`, danger = `flat` danger, IconButton = `icon`, `size="dense"` = `small`.
