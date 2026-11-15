# LookTile

Galeri look di HP (RONA): Presets, Profile, LUT. Menggantikan daftar + PreviewPane di layar sempit.

## Bentuk
- Strip (`LookStrip`) bergulir menyamping, jarak 8 px, tanpa scrollbar; tepi yang masih menyembunyikan tile memudar 24 px.
- Tile lebar 84 px: thumbnail 84 × 84 px sudut `radius-md` latar `canvas`, nama 12 px di bawahnya rata tengah satu baris terpotong.
- Terpakai (`aria-pressed`): cincin 2 px `accent-strong` pada thumbnail, nama 500 `fg`; lainnya `fg-muted`. Fokus: cincin fokus suite. Tekan: skala 0,95.
- Merender: thumbnail skeleton (Skeleton).
- Tile Impor (LUT): garis putus 1 px `border-strong`, ikon plus 20 px `fg-muted` di tengah.
- Preset HP: Tabs `chip` "All" + satu tab per folder (bergulir menyamping bila tidak muat) di atas strip. Profile dan LUT: Slider "Amount" / "Intensity" di bawah strip, hanya bila ada yang terpakai (LUT).

## Perilaku (fitur yang ada tetap)
- Ketuk = terapkan. Tekan lama tile milik user (preset, LUT) = ConfirmDialog hapus; tile bawaan tidak bisa dihapus.
- Cincin terpakai dihitung ulang saat foto berubah.
- Teks label dan dialog persis milik app (mis. "Remove {file} from your LUTs? Photos that already use it keep their look.").
