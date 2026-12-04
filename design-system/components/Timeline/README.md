# Timeline

Timeline editor KALA. Datar, menempel di bawah ToolStrip, selebar kolom kerja.

## Struktur
- Grid dua kolom: kolom kepala trek 236 px (lebar asli KALA, memuat ikon jenis, nama, dan tiga toggle; 48 px di bawah 720 px, ikon saja) dan lajur. Latar `surface-1`, tanpa kartu.
- Baris atas 32 px dengan garis bawah `border`: sudut kiri berisi pilihan tinggi trek S / M / L (SegmentedControl kecil, tiga tombol tetap terlihat, fitur yang sudah ada di KALA) dan timecode posisi / durasi 12 px tabular `fg-muted` (fitur KALA yang sudah ada, tetap tampil meski Transport juga menampilkan waktu); kanan penggaris: garis tik 1 px `border`, label 12 px `fg-subtle` tabular ("0:01"), interval mengikuti zoom.
- Urutan trek dari atas: video/overlay, teks, audio. Tinggi lajur 48 px (video, teks), 40 px (audio) pada ukuran Sedang; jarak antartrek 4 px, tanpa garis.
- Kepala trek: ikon jenis 16 px (`film`, `type`, `music`), nama 13 px `fg-muted` sentence case tanpa miring, lalu toggle (Sembunyikan/Bisukan, Kunci) Button `text` `small` ikon. App yang sudah menampilkannya terus (KALA) tetap selalu tampil; selain itu boleh muncul saat hover/fokus (selalu tampil di layar sentuh).

## Klip dan playhead
- Klip: latar `surface-3`, garis 1 px `border-strong`, sudut `radius-sm`, label 12 px `fg` satu baris terpotong elipsis. App yang sudah memberi warna klip per jenis (KALA: video, audio, teks, adjust) mempertahankannya dari token app (`clip-*`), ditambah ikon jenis di kepala trek; warna jenis tidak boleh sama dengan aksen app.
- Klip terpilih: garis 2 px `accent-strong` (aksen = pilihan). Pegangan trim muncul di kedua ujung saat terpilih.
- Playhead: garis 2 px `accent-strong` setinggi timeline dengan kepala 12 px di penggaris. Satu-satunya aksen lain di timeline.
- Lajur kosong: kotak garis putus 1 px `border` sudut `radius-md`, teks 12 px `fg-subtle` "Seret media ke sini" (app yang sudah punya teksnya sendiri memakai teks lamanya, mis. KALA "Drop here for a new track"). Timeline tanpa klip menampilkan satu kalimat 13 px `fg-muted` di bawah trek, di kolom lajur (bukan kolom kepala) sehingga playhead tidak memotongnya.

## Zoom
- Pil CanvasToolbar di kanan bawah timeline (12 px dari tepi): Perkecil timeline, Perbesar timeline, Pas ke durasi. Ctrl + gulir = zoom. Tidak ada tombol zoom di tempat lain.
