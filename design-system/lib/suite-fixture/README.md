# Contoh folder project bersama (E5-1)

`project/` adalah satu folder project sungguhan yang dibuat lewat alur nyata ketiga app (2026-11-29):
NATA memberi tanda dan menyortir dua foto ke folder `Picks` (Copy); RONA menambah keyword, menerapkan preset, dan
mengekspor `IMG_0001-edit.jpg` (dengan `source`); KALA membuat koleksi biasa `Portfolio`. Lalu satu entri `missing`
(`IMG_0007.jpg`) dan kunci tak dikenal (`ext["x-future-app"]`, `futureTopLevel`) ditambahkan.

- Isinya: 9 JPEG (7 di root, 2 di `Picks/`), `.creative-suite.json`, `.nata-sort-db.json`, `.rona-db.json`, `.kala-video-db.json` yang ditulis app masing-masing.
- `expect.json`: yang wajib terlihat tiap app saat membuka folder ini (jumlah, tanda per path, koleksi, `source`, `missing`, kunci tak dikenal, DB yang terbaca).
- **Tes app tidak pernah menulis ke sini.** Salin `project/` ke folder sementara (fs di Node, OPFS atau adapter memori di tes), buka lewat jalur buka folder app, lalu cocokkan dengan `expect.json`. Setelah satu tulisan katalog oleh app, `missing` dan kunci tak dikenal harus tetap ada.
- Periksa fixture: `pnpm suite-fixture` (katalog valid, fingerprint cocok dengan file, DB tiap app terbaca pembaca acuan).
- Mengganti fixture berarti mengulang alur di atas di ketiga app; jangan menyunting DB app dengan tangan.
