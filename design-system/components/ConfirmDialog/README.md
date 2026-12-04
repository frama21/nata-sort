# ConfirmDialog

Dialog konfirmasi untuk aksi yang tidak bisa diurungkan.

## Aturan
- Tombol konfirmasi menyebut akibatnya dengan angka ("Hapus 36 foto").
- Hanya di sini `danger` menjadi isian tombol.

## Daftar perubahan (`items`)
- Untuk konfirmasi yang menerapkan beberapa perubahan sekaligus: di bawah penjelasan, satu baris per objek. Judul 13 px tebal 500, rincian 12 px `fg-muted`, baris dipisah garis `border`. Daftar bergulir sendiri setelah 240 px, dan tombol tetap terlihat.
- Tombol konfirmasi tetap menyebut jumlahnya ("Apply 6 changes"). Label batal menyebut akibatnya bila batal berarti keluar ("Close project").

## NATA: perubahan dari app lain
- Muncul saat project dibuka bila koleksi folder sortir di katalog diubah app lain (lihat Fondasi/Katalog, "Koleksi folder NATA"). Judul "Changes from another app".
- Baris per folder:
  - rename: judul `Lama → Baru`, rincian "Rename the folder";
  - anggota: judul nama folder, rincian "N photos to copy in / move in, M to move back";
  - koleksi dihapus: rincian "Remove from the sort folders (the folder stays on disk)";
  - konflik nama: rincian "Cannot rename: a folder with this name exists", dan baris itu tidak dihitung.
- Wajib: project tidak bisa dipakai sebelum perubahan diterapkan, karena katalog adalah sumber kebenaran. Aksi: "Close project" (`text`; juga Escape dan tombol tutup) menutup project tanpa mengubah apa pun dan kembali ke halaman awal (`/`); "Apply N changes" (`flat` accent, bukan danger, karena tidak ada isi foto yang hilang) menerapkan semuanya lalu project diindeks ulang.
