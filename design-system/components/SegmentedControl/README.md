# SegmentedControl

Pilihan 2 sampai 4 opsi yang saling eksklusif, selalu terlihat.

## Kapan dipakai
Mode yang sering diganti: Salin/Pindahkan di NATA, Grid/Satu foto di RONA, rasio di KALA. Lebih dari 4 opsi: pakai Select.

## Gerak
Satu latar yang bergeser ke opsi terpilih (`translateX` + `scaleX`, bukan `left`/`width`), `dur-base` `ease-in-out`. Kurangi animasi: pindah instan.
