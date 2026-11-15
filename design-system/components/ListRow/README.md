# ListRow

Baris daftar di panel samping: preset, profil kamera, langkah history, snapshot (RONA), dan daftar serupa di app lain.

## Bentuk
- Daftar datar di panel, bukan kartu. Baris tinggi minimal 28 px (44 px di pointer kasar), padding kiri 12 px, sudut `radius-sm`.
- Label 13 px `fg` satu baris terpotong elipsis. Meta 12 px `fg-muted` tabular: di kanan (waktu history) atau di baris kedua (`twoLine`, tanggal snapshot).
- Hover (pointer halus) `surface-2`. Baris yang sedang dipakai (`aria-current`) `surface-3`, teks 500. Baris bawaan yang belum aktif (`muted`, mis. "Import" di history) teks `fg-muted`.
- Aksi ikon di kanan: Button `text` `small` ikon, 24 px di pointer halus, ukuran sentuh di pointer kasar. Tampil saat baris di-hover atau berisi fokus; di layar sentuh selalu tampil. Aksi hapus `color="danger"`.
- Kelompok (`ListGroup`): judul 12 px 500 `fg-muted` sentence case (nama folder, "Bawaan", "Preset saya"), jarak antarkelompok 8 px.

## Perilaku (fitur yang ada tetap)
- Tekan baris = pakai (terapkan preset, lompat ke langkah history). Hover atau fokus = kirim pratinjau ke PreviewPane di atas daftar; di layar sentuh, ketuk nama snapshot = pratinjau.
- Hapus preset dan hapus snapshot memakai ConfirmDialog destructive; pulihkan snapshot langsung tanpa konfirmasi. Preset bawaan tidak punya aksi hapus.
- History: terbaru di atas, maksimal 200 baris tampil, daftar bergulir sendiri (tinggi maksimal 256 px); baris terakhir "Import" adalah state awal.
- Teks label persis milik app (RONA: en.ts); panduan tidak mengganti kata.

## Baris info (KALA ClipDetails)
- Daftar fitur klip di Inspector, dikelompokkan "At the start" / "Across the clip" / "At the end" (kelompok kosong disembunyikan): ikon 16 px `fg-muted`, nama 13 px 500, nilai 13 px `fg-muted` di kanan (`meta`). Baris dengan alat = tombol yang membuka alat itu (teks pembaca layar ". Open the tool"); "+{n} more" untuk sisa. Kosong: "No effects or special settings.". Tinggi 40 px.
