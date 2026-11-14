# Checkbox

Pilihan ya atau tidak yang berlaku setelah disimpan atau dijalankan.

## Aturan
- Untuk pengaturan yang langsung berlaku, pakai Switch.
- Kotak 16px, sudut `radius-xs` 4px.
- Warna lewat `tone`: `neutral` (bawaan) isian `fg` dengan centang `bg`; `accent` isian `--accent-fill` dengan centang putih; `danger` isian `danger-fill` dengan centang putih, hanya untuk pilihan yang menghapus. Pakai neutral untuk daftar pengaturan biasa; accent bila checkbox adalah pilihan utama di layar (mis. memilih file yang akan diekspor).
- Label bisa diberi `description` satu kalimat di bawahnya (`fg-muted`, 13px). Seluruh label bisa diklik.
- Centang muncul dengan fade + scale 0.8 ke 1, `dur-fast`. Kurangi animasi: fade saja.

## Props
`label`, `description`, `tone` (`neutral` | `accent` | `danger`), `defaultChecked`, `disabled`.
