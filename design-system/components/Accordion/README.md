# Accordion

Bagian yang bisa dilipat di dalam panel samping atau sheet: kelompok slider di panel edit RONA (Cahaya, Warna, Efek), bagian Inspector KALA (Rasio, Transformasi). Juga di Settings > MCP: "Cara memakai per agent" (README SettingsDialog), dengan padding samping 0 karena sudah di dalam isi dialog. Sama di tiga app.

## Aturan
- Kepala 40 px selebar panel: panah chevron 16 px `fg-muted` di KIRI (menghadap kanan saat tertutup, ke bawah saat terbuka, putar 180 ms), judul 14 px 500, ringkasan nilai 13 px `fg-muted` tabular di kanan saat tertutup, aksi opsional di ujung kanan (Button `text` `small` ikon, mis. Atur ulang, Otomatis). Seluruh kepala kecuali aksi bisa diklik.
- Bukan pil atau kotak bergaris: kepala datar, bagian dipisah garis 1 px `border` seperti PanelSection. Padding samping mengikuti panel (16 px).
- Isi: padding 0 16 px 12 px, jarak antarbaris sesuai isinya (Slider penyesuaian 48 px per baris).
- Banyak bagian boleh terbuka bersamaan; status buka diingat per app. Tanpa animasi tinggi kecuali pengecualian suite yang sudah ada (maks 180 ms, RONA).
