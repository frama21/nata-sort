# SelectionBar

Bilah aksi untuk item yang dipilih di Grid (NATA Grid, RONA Library, KALA Media bin). Sama di tiga app.

## Aturan
- Muncul saat ada minimal satu item terpilih, melayang di **tengah bawah area Grid** sebagai overlay di atas grid (bukan baris sendiri di bawahnya, jadi tidak ada pita latar kanvas), 16 px dari bawah area grid, tetap di tempat saat grid digulir; grid memberi ruang 80 px di akhir agar baris terakhir tidak tertutup. Lebar sesuai isi maks 640 px. Latar `surface-2`, garis `border`, sudut `radius-lg`, bayangan `e1`, padding 8 px 8 px 8 px 16 px.
- Aksi boleh membuka Menu tujuan (mis. NATA desktop "Salin/Pindahkan ke folder" berisi daftar folder dengan kotak warna dan Kbd; NATA HP tidak memakai menu ini: tombol folder mengambang di atas ActionBar, lihat ActionBar), membuka ke atas. Satu tombol-menu dihitung satu aksi.
- Isi kiri ke kanan: "N terpilih" (14 px 500, angka tabular), aksi (maks 3; pertama `tonal` `accent`, lainnya `outlined`, semua `small`), lalu Button `text` `small` ikon `x` "Batalkan pilihan" (Escape juga membatalkan).
- Masuk: fade + naik 8 px 180 ms; keluar fade 120 ms. Kurangi animasi: fade saja.
- HP: menjadi ActionBar (bilah bawah) dengan isi yang sama.
