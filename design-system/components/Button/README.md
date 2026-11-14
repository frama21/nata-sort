# Button

Tombol aksi dengan empat varian: primary, secondary, ghost, danger.

## Kapan dipakai
- **primary**: satu aksi utama per layar (Buka folder, Ekspor, Pindahkan). Isian `--accent-fill`, teks putih `--on-accent` di ketiga app (4.6:1), berat 600.
- **secondary**: aksi pendamping (Batal, Pilih file lain).
- **ghost**: aksi di toolbar dan baris yang padat (Urungkan, Buka).
- **danger**: hanya di tombol konfirmasi yang menghapus file atau folder. Selalu berlabel kata kerja dan ikon tempat sampah: crimson dan ember RONA hanya berbeda 1.5:1, jadi jangan mengandalkan warna.
- Hover (pointer halus) primary dan danger menggelapkan latarnya saja: `color-mix(in srgb, var(--accent-fill) 92%, black)`. Teks putih tetap putih, kontras naik ke sekitar 5.3:1. Jangan pakai `filter: brightness()` karena ikut meredupkan teks. Tidak ada token hover terpisah.

## Props
`variant`, `size` (`dense` 28px, default 32px, `large` 44px), `icon` (nama ikon), `disabled`, `onClick`. Di pointer kasar tinggi minimum 44px.

## Gerak
Tekan: `scale(0.97)` pada `:active`, `dur-fast` `ease-out`; umpan balik saat jari menyentuh, bukan saat dilepas. Hover hanya di pointer halus. Kurangi animasi: tanpa skala.

## Aturan
- Label adalah kata kerja yang menyebut hasilnya, sentence case, tanpa panah: "Ekspor 24 foto", bukan "Submit".
- Nama aksi sama di tiga app: "Buka folder", "Ekspor", "Urungkan", "Hapus".
- Jangan pakai dua tombol primary berdampingan.
