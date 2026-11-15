# Progress

Bilah progres dengan label dan persen tabular. Isian memakai `--accent` app.

## Kontras
- Isian memakai `--accent`, yaitu warna logo, yang di tema terang tidak lolos 3:1 terhadap trek (temuan RONA: teal 2,38:1). Label teks dan persen tabular selalu ada, jadi progres tidak pernah hanya bergantung pada warna isian. Bila isian dipakai tanpa label, pakai `--accent-strong`.
- Danger-fill di atas `surface-1` tema gelap hanya 2,84:1; jangan jadikan bilah merah sebagai satu-satunya tanda kesalahan, sertakan ikon dan teks.

## Baris status proses (KALA stabilizer)
- Satu baris 24 px di bawah kontrolnya. Berjalan: Progress linear + label ("Analysing camera motion") + Button `text` `small` ikon batal. Gagal: teks `danger` dengan ikon (role alert) + Button "Try again". Selesai: ikon centang dan teks `success` "Stabilized", hilang setelah jeda; keterangan zoom lewat Tooltip.
