# SettingsAppearance

Bagian Tampilan di Pengaturan, sama di tiga app: tema, warna aksen, bahasa, dan Kurangi animasi.

## Isi
- **Tema**: Gelap (bawaan) atau Terang. Tidak ada opsi ikuti sistem.
- **Warna aksen**: tiga pilihan dari logo suite, yaitu teal (NATA), ember (RONA), biru (KALA). Bawaan adalah warna logo app itu sendiri. Bentuk SelectionMark tetap bentuk app; hanya warnanya yang ikut aksen.
- **Bahasa**: Bahasa Indonesia atau English.
- **Kurangi animasi**: switch, bawaan mati. Saat menyala, gerak geser dan skala dimatikan; fade tetap. Pengaturan reduce motion perangkat tidak dipakai.

## Penerapan di app
- Simpan per app (origin berbeda): `theme`, `accent`, `reduceMotion`.
- Pasang `data-theme`, `data-accent`, dan `data-reduce-motion` di `<html>` sebelum paint lewat skrip kecil dari origin app sendiri (mis. `/boot-prefs.js`), karena CSP melarang skrip inline. Ini juga mencegah kilatan tema.
- Perbarui `<meta name="theme-color">` dari skrip yang sama setiap tema berganti, dengan warna `surface-1` tema aktif.
- Lewat prop `target`, atribut dapat dipasang di elemen lain selain `<html>`. Story di Storybook memakai ini agar hanya bingkai story yang berubah.
