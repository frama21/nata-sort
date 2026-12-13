# SegmentedControl

Pilihan 2 sampai 4 opsi yang saling eksklusif, selalu terlihat.

## Kapan dipakai
Mode yang sering diganti: Salin/Pindahkan di NATA, Grid/Satu foto di RONA, rasio di KALA. Lebih dari 4 opsi: pakai Select.

## Lebar
- Teks opsi selalu satu baris, tidak pernah membungkus atau keluar dari pil.
- Di panel sempit dan sheet (lebar terbatas, mis. panel Info 240 px) pakai `fill`: kontrol selebar wadah, opsi sama lebar, label yang tidak muat memakai elipsis (nama lengkap tetap dibaca pembaca layar). Kontrol tidak pernah lebih lebar dari wadahnya.

## Gerak
Satu latar yang bergeser ke opsi terpilih (`translateX` + `scaleX`, bukan `left`/`width`), `dur-base` `ease-in-out`. Kurangi animasi: pindah instan. Belum ada opsi terpilih (mis. alat Healing belum dipilih): latar tidak tampil; saat opsi pertama dipilih latar muncul langsung di tempatnya, tanpa bergeser dari tepi.

## Fokus di bilah alat
- Di TopBar dan bilah alat kanvas: pilihan lewat pointer (klik/ketuk) mengembalikan fokus ke kanvas/viewer, supaya pintasan layar (panah pindah foto) tetap jalan. Pilihan lewat keyboard (Tab lalu panah) menjaga fokus di kontrol, perilaku radiogroup biasa.
