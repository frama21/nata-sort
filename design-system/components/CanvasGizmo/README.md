# CanvasGizmo

Gizmo mask di atas foto (RONA: linear, radial, kuas). SVG overlay di atas viewer, `touch-action: none`, di atas lapisan foto (`z-sticky`).

## Gambar
- Warna gizmo `#ffffff` dengan bayangan `drop-shadow(0 0 1px rgb(0 0 0 / .8))` agar terbaca di foto terang dan gelap. Bukan aksen: gizmo alat, bukan pilihan.
- Linear: garis tengah 1,5 px dan dua garis batas 1 px putus-putus; titik awal lingkaran terisi r 6, titik akhir lingkaran kosong r 6 garis 2 px.
- Radial: elips garis 1,5 px, titik pusat terisi r 3, pegangan radius X dan Y lingkaran kosong r 6, pegangan putar r 6 di atas elips berjarak 22 px. Saat memutar: badge sudut 12 px tabular di dekat pegangan (latar `surface-2` 90%, garis `border`, sudut `radius-sm`, padding 2 × 6 px).
- Kuas: lingkaran ukuran kuas (garis 1,5 px) dan lingkaran feather di dalamnya (1 px putus-putus); kursor sistem disembunyikan. Gradien: kursor crosshair.

## Perilaku (fitur yang ada tetap)
- Aktif hanya saat alat kuas/linear/radial aktif. Area sentuh pegangan 12 px. Seret pegangan = ubah; seret di luar pegangan = gradien baru (membuat mask bila belum ada); seret di dalam radial = pindah. Tombol kiri saja, pointer capture.
- Satu langkah undo per goresan atau seretan.
- Pegangan keyboard (WCAG 2.5.7): satu tombol 24 px tak terlihat per pegangan di atas gizmo, cincin fokus suite saat fokus keyboard; panah geser, Shift = 10 px; simpan saat tombol dilepas; nilai diumumkan. Label milik app ("Gradient start point", "Radial gradient centre", …).

## Gizmo lain (KALA)
- Kotak teks terpilih di pratinjau: empat tombol bulat 28 px di sudut (Delete text, Edit text, Duplicate text, Turn and resize yang diseret), latar `surface-2` garis 1 px `border`, ikon 16 px; ukuran sentuh di pointer kasar. Garis kotak 1 px putih dengan bayangan gizmo.
- Mask sheet: garis bentuk dan pegangan sama dengan gizmo RONA di atas (pointer saja).
- Loupe pemilih warna (Chroma key, Background colour, white balance): lingkaran 100 px dengan cincin kotak-kotak, kotak tengah 10 px bergaris putih; seret untuk memilih, petunjuk "Drag to select color". Petunjuk dua jari di latar ("Use both fingers to resize your video") 13 px di atas pratinjau.
