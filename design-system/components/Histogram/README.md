# Histogram

Histogram di puncak panel kanan layar edit (RONA Develop; KALA memakai pola yang sama untuk scopes bila ditampilkan di panel).

## Aturan
- Di puncak panel kanan histogram **full-bleed**: selebar panel penuh, tanpa padding, margin, atau sudut, tinggi 128 px, latar `canvas`, tanpa garis (garis bawah 1 px `border` ada di bawah baris eksposur). Di tempat lain (sheet Info HP) tetap area 80 px dengan sudut `radius-md`. Tiga kanal R, G, B sebagai area semi-transparan (opasitas 0,55, campuran `screen`), warna `danger`/`success`/`info` versi grafik. Tanpa sumbu dan angka.
- Di bawahnya satu baris 12 px `fg-muted` tabular, rata tengah: ISO, kecepatan, bukaan (kosong: "Tanpa data eksposur"). Versi full-bleed: baris ini diberi padding 8 px atas-bawah dan 16 px kiri-kanan, sejajar isi panel. Tanpa ikon segitiga clipping kecuali sebagai tombol (Button `text` `small`) di pojok atas area.
- Di HP histogram tampil di sheet Info; app boleh menyediakan overlay histogram kecil di kiri atas kanvas yang bisa dimatikan lewat Pengaturan ("Tampilkan histogram di foto"): area 104x48, latar `canvas` 80%, sudut 8, tanpa garis.
