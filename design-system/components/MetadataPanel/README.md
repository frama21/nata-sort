# MetadataPanel

Panel info file: katalog di atas, lalu kelompok File dan Kamera.

## Aturan
- Judul kelompok `body-strong` sentence case, bukan label uppercase.
- Nilai memakai angka tabular. Kosong ditulis "Tidak ada", bukan tanda strip.

## Kelompok Katalog
- Tiga kolom bertumpuk (kunci 13 px `fg-muted` di atas, kontrol selebar panel): **Rating** (CatalogMarks `editable`, klik bintang yang sama mengosongkan), **Label** (SwatchPicker dengan "Tanpa warna", merah, kuning, hijau, biru, ungu, lalu satu sel warna custom yang membuka ColorPicker di popover; satu-satunya jalan untuk ungu, warna custom, dan untuk label di layar sentuh), **Penanda** (SegmentedControl: Dipilih dengan bendera bercentang, Tanpa flag dengan bendera outline, Ditolak dengan bendera bersilang, dalam urutan itu).
- Baris Label selalu satu baris: SwatchPicker `compact` (lingkaran 22 px, jarak 8 px, tersebar rata selebar panel, tanpa membesar di layar sentuh), seperti bintang rating dan bendera; sama di panel kiri desktop dan bilah penanda HP (MarksBar).
- **Tooltip**: tiap opsi Penanda punya tooltip dengan nama (Dipilih, Tanpa flag, Ditolak) dan pintasannya (P, X; Tanpa flag tanpa pintasan), juga saat hanya ikon yang tampil; bintang dan lingkaran label punya tooltip nama dan pintasan (Shift 1 sampai 9) dengan teks yang sama di baris tanda HP. Popover warna custom label berjudul "Warna label custom" dengan tombol Kembali (lihat ColorPicker).
- Ini kontrol mouse dan sentuh untuk semua tanda katalog; pintasan keyboard tetap seperti di Fondasi/Katalog. Perubahan langsung tersimpan, tanpa tombol simpan dan tanpa toast.
- Beberapa item dipilih: perubahan berlaku untuk semua item terpilih; nilai yang tampil dan arah toggle mengikuti item yang sedang dilihat.
- Katalog `corrupt` atau `readonly`: ketiga kontrol nonaktif (`disabled`), nilai tetap tampil.
- KALA memakai kelompok Katalog yang sama di panel info aset Media Bin (CatalogMarks `editable`, SwatchPicker, SegmentedControl), diubah dengan mouse atau sentuh, tanpa pintasan katalog (lihat MediaThumbnail, "Media Bin KALA").
- **NATA:** kelompok ini tidak ada di MetadataPanel. NATA menaruhnya sebagai PanelSection tersendiri "Katalog" (ikon bintang) di panel kerja kiri, tepat di bawah Folder sortir; di HP ikut sheet folder. Isinya, urutan, dan aturannya sama dengan di atas. Alasannya: di NATA rating dan penanda diberi sambil menyortir, jadi letaknya di samping folder. MetadataPanel NATA mulai dari kelompok File. Di panel kiri (240 px) segmen Penanda mengikuti lebar isinya, dan bila kontrol lebih sempit dari 220 px ikon Dipilih/Ditolak disembunyikan (container query) agar teks "Tidak ada / Dipilih / Ditolak" tetap utuh; di sheet HP ikon tetap tampil.

## Baris "From" (asal file, E3-5)
- Di kelompok File, baris KeyValue terakhir: kunci "From" (bahasa Indonesia: "Dari"), nilai `nama-file.jpg · RONA` (nama file dari `source.path` tanpa folder, lalu nama app pendek NATA/RONA/KALA). Hanya muncul bila entri katalog file itu punya `source`.
- Nilai teks biasa, tidak bisa diklik; `title` berisi path lengkap. Sumber yang sudah tidak ada di project tetap ditampilkan sama.
- Dipakai RONA (panel info foto) dan KALA (panel info aset Media Bin). NATA tidak menampilkannya.
- **KALA:** dialog info aset belum punya kelompok File (hanya satu baris meta di bawah judul). Baris "From" tampil tepat di bawah baris meta itu, sebagai satu baris kunci-nilai yang sama dengan baris kunci-nilai di SettingsDialog (kunci `fg-muted` kiri, nilai kanan).

## Baris per kolom data
- App yang menampilkan ISO, rana, dan bukaan sebagai baris terpisah (NATA) mempertahankannya; tiap nilai satu baris KeyValue. Ringkasan "Eksposur" satu baris hanya untuk app yang memang sudah memakainya.
