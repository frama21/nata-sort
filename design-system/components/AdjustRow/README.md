# AdjustRow

Baris item penyesuaian KALA (Adjust): Presets, Brightness, Exposure, … Grain. Item halaman (HSL, Graphs, Wheels, Look) membuka sub-halaman dengan PanelHeader.

## Bentuk
- Satu baris bergulir menyamping tanpa scrollbar, tepi memudar 24 px, jarak 4 px.
- Item lebar 72 px: lingkaran 44 px latar `surface-3` berikon 20 px `fg-muted`, label 12 px di bawah (satu baris, terpotong).
- Item aktif (`aria-pressed`): cincin 2 px `accent-strong` di lingkaran, ikon dan label `fg`. Item yang nilainya berubah dari bawaan: titik 5 px `fg` di kanan atas lingkaran (bukan aksen: aksen hanya pilihan).
- Di bawah baris: Slider item aktif (rentang milik KALA, −100..100 terpusat atau 0..100), tombol Pick a gray untuk Temperature/Tint, lalu bar aksi (PanelBar): Reset (outlined, ConfirmDialog "Reset adjustments"), Hold to compare (ikon mata, tahan dengan pointer, Space, atau Enter), Apply to all (hanya mode klip).
- Scopes di atas baris (lihat GraphEditor), sesuai aturan tinggi/lebar KALA.

## Perilaku (fitur yang ada tetap)
- Slider pratinjau langsung, satu undo per seretan. Lapisan penyesuaian: hanya AdjustPanel, tanpa Apply to all.
- Item tidak punya navigasi panah (perilaku KALA saat ini); tetap bisa dicapai dengan Tab.
