# Transport

Baris pemutaran video (KALA preview; RONA/NATA bila memutar video).

## Posisi
- Di dalam kolom kanvas, tepat di bawah area gambar, selebar kolom. Tinggi 48 px, padding samping 12 px, latar sama dengan kanvas (`canvas`), tanpa garis dan tanpa kartu.
- Pil CanvasToolbar (ukuran preview) berada di kanan bawah **area gambar**, di atas baris ini. Legenda pintasan (ShortcutHelp `items`) di bawah baris ini, di luar area gambar, tidak pernah menimpa gambar atau baris transport.
- Tombol putar besar di tengah gambar dan tombol layar penuh di kiri bawah gambar yang sudah ada di app (KALA) tetap ada di tempatnya, bergaya Button `tonal` ikon; empty state preview ("Tambahkan media...") di tengah area gambar dan tidak terpotong oleh bingkai rasio.

## Isi
- Kiri: timecode 13 px tabular, posisi `fg`, " / durasi" `fg-muted`. Lebar tetap sesuai format terpanjang agar tidak bergeser.
- Tengah (benar-benar di tengah kolom): Bingkai sebelumnya (Button `text` ikon), Putar/Jeda (Button `tonal` ikon), Bingkai berikutnya. Spasi untuk putar/jeda.
- Kanan: Layar penuh (Button `text` ikon). Alat lain milik app (loop, volume pratinjau) di kanan sebelum Layar penuh, maksimal 2.
- Di HP sama, tinggi 48 px; tombol bingkai disembunyikan di bawah 480 px.

## Bilah cari dan suara (pilihan)
Untuk app yang memutar berkas video (NATA). Tanpa keduanya baris tetap seperti di atas.
- Bilah cari (`seek`): trek Slider (`cs-range`, isian `--accent-strong` dari kiri) selebar baris dengan padding samping 12 px, tepat di atas baris; tinggi 24 px (44 px di pointer kasar). Tanpa label tampak; nama aksesibel "Cari posisi".
- Suara (`volume`, `muted`): tombol Bisukan/Bunyikan (Button `text` ikon) lalu bilah volume 80 px, di kanan sebelum Layar penuh. Dihitung satu alat dari maksimal 2. Bilah volume disembunyikan bila kolom lebih sempit dari 520 px; tombolnya tetap.
- Fokus di pemutar: Spasi putar/jeda, panah kiri/kanan mundur/maju 5 detik, panah atas/bawah volume. Tombol bingkai menjeda dulu lalu mundur atau maju satu bingkai.
