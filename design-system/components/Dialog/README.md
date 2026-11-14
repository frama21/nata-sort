# Dialog

Dialog di tengah (desktop) dan sheet bawah (mobile) dengan judul, isi, dan aksi.

## Aturan
- Judul berupa pertanyaan atau aksi ("Ganti nama folder").
- Aksi di kanan bawah: batal (ghost) lalu aksi utama (primary).
- Scrim `scrim` tanpa blur. Panel `surface-2`, `radius-lg`, `shadow-e2`. Sheet memakai `radius-xl` di sudut atas.

## Gerak
- Dialog: scrim fade, panel `scale(0.96)` ke 1 dari tengah (tidak terikat pemicu), `dur-slow` 280ms `ease-out`. Keluar lewat jalur yang sama.
- Sheet: geser dari bawah `translateY(100%)` ke 0 dengan `ease-sheet`; tinggi tidak dianimasikan. Isi sheet `overscroll-behavior: contain`, padding bawah ditambah `env(safe-area-inset-bottom)`.
- Escape dan klik scrim menutup. Kurangi animasi: hanya fade.

## Sheet menempel (dock)
- Varian non-modal untuk panel kerja di HP (inspector dan efek KALA, panel edit RONA, panel folder NATA): menempel di bawah setinggi 45dvh, tanpa scrim, kanvas tetap terlihat dan bisa dipakai.
- Pegangan, radius, safe-area, dan gerak `ease-sheet` sama dengan sheet modal. Menggantikan dock khusus KALA.
- Bedakan secara eksplisit: sheet modal memakai `role="dialog"` + `aria-modal="true"` dan `data-modal="true"`; sheet menempel memakai `aria-modal="false"` dan `data-modal="false"`. Penjaga pintasan keyboard app hanya mematikan pintasan saat ada lapisan `data-modal="true"` terbuka, supaya sortir dan edit tetap jalan saat panel menempel.
