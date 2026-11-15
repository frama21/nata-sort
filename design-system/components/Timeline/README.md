# Timeline

Timeline editor KALA. Datar, menempel di bawah ToolStrip, selebar kolom kerja.

## Struktur
- Grid dua kolom: kolom kepala trek 160 px (48 px di bawah 720 px, ikon saja) dan lajur. Latar `surface-1`, tanpa kartu.
- Baris atas 32 px dengan garis bawah `border`: sudut kiri berisi Button `text` `small` "Trek" + chevron (Menu tinggi trek Kecil/Sedang/Besar dan tambah trek); kanan penggaris: garis tik 1 px `border`, label 12 px `fg-subtle` tabular ("0:01"), interval mengikuti zoom.
- Urutan trek dari atas: video/overlay, teks, audio. Tinggi lajur 48 px (video, teks), 40 px (audio) pada ukuran Sedang; jarak antartrek 4 px, tanpa garis.
- Kepala trek: ikon jenis 16 px (`film`, `type`, `music`), nama 13 px `fg-muted` sentence case tanpa miring, lalu toggle (Sembunyikan/Bisukan, Kunci) Button `text` `small` ikon yang muncul saat hover/fokus (selalu tampil di layar sentuh).

## Klip dan playhead
- Klip: latar `surface-3`, garis 1 px `border-strong`, sudut `radius-sm`, label 12 px `fg` satu baris terpotong elipsis. Jenis dibedakan dari trek, bukan warna.
- Klip terpilih: garis 2 px `accent-strong` (aksen = pilihan). Pegangan trim muncul di kedua ujung saat terpilih.
- Playhead: garis 2 px `accent-strong` setinggi timeline dengan kepala 12 px di penggaris. Satu-satunya aksen lain di timeline.
- Lajur kosong: kotak garis putus 1 px `border` sudut `radius-md`, teks 12 px `fg-subtle` "Seret media ke sini". Timeline tanpa klip menampilkan satu kalimat 13 px `fg-muted` di bawah trek.

## Zoom
- Pil CanvasToolbar di kanan bawah timeline (12 px dari tepi): Perkecil timeline, Perbesar timeline, Pas ke durasi. Ctrl + gulir = zoom. Tidak ada tombol zoom di tempat lain.
