# Histogram

Histogram di puncak panel kanan layar edit (RONA Develop; KALA memakai pola yang sama untuk scopes bila ditampilkan di panel).

## Aturan
- Area 248 x 80 px (selebar panel dikurangi padding 16), latar `canvas`, sudut `radius-md`, tanpa garis. Tiga kanal R, G, B sebagai area semi-transparan (opasitas 0,55, campuran `screen`), warna `danger`/`success`/`info` versi grafik. Tanpa sumbu dan angka.
- Di bawahnya satu baris 12 px `fg-muted` tabular: ISO, kecepatan, bukaan (kosong: "Tanpa data eksposur"). Tanpa ikon segitiga clipping kecuali sebagai tombol (Button `text` `small`) di pojok atas area.
- Di HP histogram tampil di sheet Info; app boleh menyediakan overlay histogram kecil di kiri atas kanvas yang bisa dimatikan lewat Pengaturan ("Tampilkan histogram di foto"): area 104x48, latar `canvas` 80%, sudut 8, tanpa garis.
