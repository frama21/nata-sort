# Tabs

Tab untuk berpindah antar panel di area yang sama.

## Aturan
- Garis aktif 2px memakai `--accent-strong`. Teks aktif `fg`, lainnya `fg-muted`.
- Nama tab satu atau dua kata, sentence case. Panah kiri dan kanan berpindah tab.

## Gerak
Satu garis yang bergeser ke tab aktif (`translateX` + `scaleX`), `dur-base` `ease-in-out`. Kurangi animasi: pindah instan.
