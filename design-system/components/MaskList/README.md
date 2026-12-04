# MaskList

Panel masking RONA (alat "masking" dari rail; di HP sheet "masks"). Panduan ini mengatur tampilan; jenis mask, aksi, pintasan, dan teks tetap milik RONA.

## Susunan
- Panel datar, padding 8 px (HP 4 px), jarak 8 px (HP 6 px). Bukan kartu di dalam panel.
- Atas: Menu pemicu "Create mask" (Button `outlined` `small` `block`, ikon plus). Isi: Brush [K], Linear gradient [M], Radial gradient [⇧M], pemisah, judul kelompok "AI Masks — on-device", Select subject dan Select background dengan lencana "AI" (nonaktif saat AI bekerja; keterangan lewat Tooltip). Pemicu nonaktif bila jumlah mask mencapai batas app.
- Kosong: satu kalimat 13 px `fg-muted` rata tengah ("No masks yet. Create one to apply local adjustments.").
- Daftar mask, lalu kaki panel: garis atas 1 px `border`, Switch "Show overlay" di kiri, Button `text` `small` `danger` "Clear all masks" di kanan (nonaktif bila kosong; ConfirmDialog destructive "Remove all masks from this image?", tombol "Clear").

## Baris mask
- Kepala 32 px (44 px di pointer kasar): Button `text` `small` ikon mata (tampil/sembunyi, `aria-pressed`), tombol nama 13 px satu baris terpotong (tekan = pilih mask + aktifkan alatnya), Button ikon Invert (`aria-pressed`, aktif berwarna `fg`), Button ikon hapus `danger` (tanpa konfirmasi, perilaku RONA).
- Tombol mata, Invert, dan hapus satu gaya: Button `text` tanpa isian (juga bila app memakai Toggle); keadaan nyala hanya lewat warna ikon (`fg`, mati `fg-subtle`), tanpa latar.
- Mask aktif: latar baris `surface-2`, garis kiri 2 px `accent-strong` (aksen = pilihan). Lainnya datar; hover `surface-2`.
- Mask yang bergabung ke grup di atasnya (Add, Subtract, Intersect): menjorok 12 px dengan garis kiri 2 px `border-strong`, glyph mode 12 px tabular `fg-muted` (+, −, ∩) sebelum ikon mata, keterangan lewat Tooltip "Combines into the group above ({mode})".
- Isi mask aktif di bawah kepala, padding 8 px: Tabs `chip` Light / Color / Effects / Shape (komponen grup: hanya Shape + catatan 12 px `fg-muted` "Adjustments come from the…").
- Tab penyesuaian: Slider penyesuaian (lihat Slider) dengan NumberField nilai, reset per slider, label petunjuk (lihat Slider, "Label petunjuk"). Rentang milik RONA (Exposure ±5 langkah 0,01; lainnya ±100).
- Tab Shape: baris "Combine" (mask ke-2 dst.) dengan Select kecil New mask / Add / Subtract / Intersect; Slider "Density"; linear dan radial: grid dua kolom NumberField posisi (X %, Y %, Direction °, Feather % / Radius X %, Radius Y %), legenda tersembunyi "Gradient position and size"; radial: Slider "Feather", "Angle"; kuas: blok setelan (latar `surface-2` sudut `radius-md` padding 8 px; HP tanpa latar) berisi catatan "Paint with K", Switch "Erase", Slider "Size", "Feather", "Flow" dengan nilai teks tabular (tanpa NumberField).

## Perilaku (fitur yang ada tetap)
- Tiap perubahan satu langkah undo. Overlay merah dan gizmo hanya tampil saat panel terbuka; overlay disembunyikan selama slider diseret.
- Pintasan K, M, Shift+M (konteks Develop). Gizmo di foto: lihat CanvasGizmo.
