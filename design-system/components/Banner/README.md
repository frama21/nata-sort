# Banner

Pesan yang menetap di atas area kerja sampai masalahnya selesai.

## Aturan
- Warning dan danger dibedakan garis tepi dan ikon, bukan hanya warna ikon.
- Tombol aksi di kanan, rata tengah vertikal terhadap banner.
- Judul menyebut apa yang terjadi, isi menyebut dampaknya dan langkah berikutnya.

## Nada success
- `tone="success"`: garis 1 px `success` dan ikon centang `success`, `role="status"`. Untuk catatan hasil yang tetap tampil di halaman (NATA: catatan berhasil di editor). Konfirmasi sesaat tetap memakai Toast.

## Katalog rusak
- `tone="danger"`, judul "Katalog bersama rusak", isi satu kalimat: tanda dan koleksi hanya dibaca sampai dipulihkan, file rusak disimpan sebagai salinan (karantina), tidak dihapus.
- Aksi di kanan: "Pulihkan dari cadangan" (Button `outlined` `small`) bila `.creative-suite.json.bak` valid, selain itu "Mulai katalog baru". Satu aksi saja, sesuai keadaan. Tombol tutup (ikon `x`) menyembunyikan banner untuk sesi ini; katalog tetap hanya dibaca.
- Setelah berhasil: banner hilang dan satu Toast success "Katalog dipulihkan" atau "Katalog baru dimulai".
