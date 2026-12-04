# GraphEditor

Editor grafis panel efek KALA: kurva nada (Graphs), kurva kecepatan (CurveEditor), roda warna (Colour wheels), dan scopes. Gambar dan matematika milik app; panduan menetapkan bingkai, garis, pegangan, dan target sentuh agar ketiganya serupa.

## Bingkai
- Latar `canvas`, sudut `radius-md`, garis 1 px `border`. Grid 1 px `border` (kurva: 25/50/75 %; kecepatan: tiga garis dengan label sumbu 12 px tabular `fg-subtle` 10x, 1x, 0.1x).
- Kurva aktif 2 px `fg`; kurva kanal lain samar (1 px `fg-subtle` 50%). Kanal berwarna (Red, Green, Blue) memakai warna kanalnya, bukan aksen.
- Pegangan (titik kurva, beat kecepatan): cakram 16 px (titik kurva 18 px) `fg` dengan garis 2 px `bg`, target sentuh 44 px, `role="slider"` dengan label app ("Point {n} of {count}", "Speed at {percent} %"). Terpilih atau di playhead: 20 px, cincin 2 px `accent-strong`. Fokus: cincin fokus suite.
- Playhead di kurva kecepatan: garis 2 px `accent-strong` (sama dengan Timeline).
- Roda warna: lingkaran maksimal 176 px dengan roda conic, puck 18 px putih bergaris 2 px `brand-ink`; `role="img"`; slider di sampingnya adalah bentuk keyboard-nya.
- Scopes: kanvas 4:1, isian `fg` 60%, Tabs Histogram / Waveform / Parade / Vectorscope di atasnya (lihat Histogram untuk RONA).

## Perilaku (fitur yang ada tetap)
- Kurva: seret titik = pindah; tekan pada kurva (dalam 18 px) = tambah titik; dua ketuk dalam 350 ms = hapus titik tengah; panah 0,01 (Shift 0,05), Delete/Backspace hapus. Petunjuk di bawah 12 px `fg-muted`; titik terpilih menampilkan "(x, y)".
- Kecepatan: Play/Pause, Add beat / Delete beat (2 sampai 12 beat), "Speed: x.x x" saat beat ditahan, Up/Down ×1,1, PageUp/Down ×2, Home 0.1x, End 10x, Left/Right 1 % klip; bar bawah Reset | nama | Selesai.
- Roda: seret dengan pointer, klik ganda ke tengah. Scopes disembunyikan pada tinggi 420 px atau kurang, dan di halaman Adjust kecuali lebar 1024 px ke atas.
