# PreviewPane

Kotak pratinjau 3:2 di atas daftar yang bisa di-hover: Presets, Profile (desktop), History, Snapshots (RONA). Satu komponen menggantikan tiga salinan tulis tangan.

## Bentuk
- Padding 8 px, garis bawah 1 px `border` memisahkan dari daftar.
- Bingkai `aspect-ratio: 3 / 2`, sudut `radius-md`, latar `canvas`, gambar `object-fit: contain`.
- Keterangan nama item 12 px 500 `fg` satu baris di bawah bingkai (bukan di atas gambar: tanpa scrim gradien, sesuai aturan materi user tenang).
- Idle dan merender: satu kalimat 12 px `fg-muted` di tengah bingkai. Teks idle milik app ("Hover a preset to preview", "Hover a profile to preview it", "Hover a state to preview", "Hover a snapshot to preview"); saat merender "Rendering preview…".

## Perilaku (fitur yang ada tetap)
- Pratinjau dikirim oleh hover atau fokus baris (ListRow); render di-cache per kunci dan dibatalkan saat pointer pindah.
- Di HP pratinjau diganti galeri LookTile (Presets, Profile, LUT); History dan Snapshots di HP tetap memakai kotak ini.
