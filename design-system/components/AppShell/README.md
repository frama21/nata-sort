# AppShell

Kerangka layar kerja: TopBar, panel kiri, kanvas, panel kanan, StatusBar.

## Aturan
- Panel `surface-1` dengan garis `border`; kanvas `canvas` netral.
- Di layar sempit panel menjadi sheet bawah; kanvas tetap penuh.
- Isi panel tengah berbeda per app (grid, viewer, timeline), kerangka tetap sama.

## Gerak
- Saat project dibuka (sekali), panel kiri dan kanan masuk dari sisinya: geser 8px + fade, 280ms `ease-out`. Kanvas dan isi tidak beranimasi. Sama di tiga app.
- Saat project ditutup: workspace memudar 200ms `ease-out`, lalu Launcher masuk. Tidak ada `ease-in`.
- Kurangi animasi: fade saja.
