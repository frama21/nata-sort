# Dialog

Dialog di tengah (desktop) dan sheet bawah (mobile) dengan judul, isi, dan aksi.

## Aturan
- Tombol aksi selalu satu baris, rata kanan: batal (text) di kiri, aksi utama di kanan. Jangan menumpuk ke bawah; persingkat label bila tidak muat (lebar dialog minimal 304px di HP).
- Judul berupa pertanyaan atau aksi ("Ganti nama folder").
- Aksi di kanan bawah: batal (`variant="text"`) lalu aksi utama (`variant="flat"` + `color="accent"`).
- Scrim `scrim` tanpa blur. Panel `surface-2`, `radius-lg`, `shadow-e2`. Sheet memakai `radius-xl` di sudut atas.

## Gerak
- Dialog: scrim fade, panel `scale(0.96)` ke 1 dari tengah (tidak terikat pemicu), `dur-slow` 280ms `ease-out`. Keluar lewat jalur yang sama.
- Sheet: geser dari bawah `translateY(100%)` ke 0 dengan `ease-sheet`; tinggi tidak dianimasikan. Isi sheet `overscroll-behavior: contain`, padding bawah ditambah `env(safe-area-inset-bottom)`.
- Escape dan klik scrim menutup. Kurangi animasi: hanya fade.

## Sheet menempel (dock)
- Varian non-modal untuk panel kerja di HP (inspector dan efek KALA, panel edit RONA, panel folder NATA): menempel di bawah, tinggi maksimal 40dvh (35dvh bila tinggi layar di bawah 760px), tanpa scrim, kanvas tetap terlihat dan bisa dipakai. Toolbar di atasnya dibuat ringkas di HP (ikon saja, kontrol 44px).
- Tidak tertutup oleh ketukan di luar panel, karena user memang bekerja di kanvas sambil panel terbuka. Di Base UI pakai `disablePointerDismissal`; tutup lewat tombol tutup, pegangan, atau Escape.
- Pegangan, radius, safe-area, dan gerak `ease-sheet` sama dengan sheet modal. Menggantikan dock khusus KALA.
- NATA panel folder di HP: menempel rapat di atas ActionBar (tanpa jarak; safe-area diurus ActionBar), tanpa bayangan (cukup garis atas, bayangan akan jatuh ke bilah di bawahnya). Tombol ActionBar tetap bisa diketuk saat sheet terbuka, dan **Sortir** membuka sekaligus menutup sheet (toggle).
- Bedakan secara eksplisit: sheet modal memakai `role="dialog"` + `aria-modal="true"` dan `data-modal="true"`; sheet menempel memakai `aria-modal="false"` dan `data-modal="false"`. Penjaga pintasan keyboard app hanya mematikan pintasan saat ada lapisan `data-modal="true"` terbuka, supaya sortir dan edit tetap jalan saat panel menempel.

- Ukuran sheet per panel (KALA SHEET_SIZES, tetap): fit/slim/compact tinggi mengikuti isi sampai batas di atas dengan strip timeline di atas sheet; medium 19,5 rem; tall sampai batas dock. Bar sheet memakai PanelHeader (aksi kiri, judul, centang tutup); centang hanya menutup karena perubahan langsung diterapkan. Di luar orientasi potret sheet menjadi modal.

## Sheet alat HP (layar edit)
- Sheet menempel di atas ActionBar, tinggi mengikuti isi sampai maks 40dvh (35dvh bila tinggi layar < 760 px); kepala 40 px: kiri tombol kembali "Semua alat" (saat di dalam alat), tengah pegangan, kanan Urungkan, Ulangi, Info (Button `text` `small` ikon). **RONA Develop HP (keputusan user 2026-12-14, gaya 14 November):** sheet tanpa kepala dan tanpa sudut membulat; Urungkan, Ulangi, Info tetap di TopBar; sheet ditutup dengan mengetuk lagi kategori yang aktif di ActionBar atau Escape; tanpa grid ubin alat dan tanpa "All tools" (keputusan user 2026-12-14): alat dipilih hanya lewat baris alat Edit.

## Fitur RONA yang dipertahankan
- Dialog Copy diagnostics: menampilkan teks diagnostik (area teks baca saja, monospace 12 px) untuk ditinjau, lalu tombol Salin (flat accent) dan Tutup, satu baris.

- **Sheet bawah dan dock di HP (2026-12-20):** kepala 44 px (hanya pegangan di tengah, tanpa ikon X; tombol tutup tersisa tersembunyi untuk pembaca layar) tetap di atas dan tidak ikut menggulir; hanya isi di bawahnya yang menggulir. Tarik kepala ke bawah menutup sheet seperti sheet native: sheet mengikuti jari, menutup bila ditarik lebih dari 96 px atau disentak cepat (lebih dari 24 px, kecepatan di atas 0,6 px/ms), kalau tidak kembali ke posisi semula. Escape (dan scrim pada sheet modal) tetap menutup.


- **Dialog tengah di HP (2026-12-20):** di bawah 640 px dialog tengah (mis. Settings) tampil sebagai sheet bawah dengan kepala yang sama dan bisa ditarik ke bawah; ikon X tidak terlihat di HP. **Aturan ikon X:** bila dialog sudah punya tombol Batal atau Tutup sendiri di footer, jangan tambah ikon X (prop `closeButton={false}`); tombol tersembunyi tetap ada agar tarik ke bawah dan pembaca layar bisa menutup.
