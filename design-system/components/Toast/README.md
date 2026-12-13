# Toast

Kabar singkat setelah aksi, muncul di kanan bawah (desktop) atau bawah tengah (HP), di atas bilah aksi atau sheet menempel. Di HP toast tidak boleh menutupi top bar dan toolbar.
- Saat keyboard virtual terbuka, tinggi layar bisa tinggal sekitar 340px (diuji di HP 411x730). Susunan di atas bilah aksi dan sheet menempel lalu menimpa toolbar, jadi pada `(max-width: 767px) and (max-height: 500px)` toast turun ke tepi bawah layar, singkat, tepat di atas bilah aksi.

## Posisi
- Atribut `data-position` pada `.cs-toasts`: `top-left`, `top-center`, `top-right`, `bottom-left`, `bottom-center`, `bottom-right` (bawaan desktop). Bawaan HP: `bottom-center`.
- Jarak ke tepi 16px (`--toast-inset`), ditambah safe-area. Tengah selebar isinya, maksimal 420px dan sisa 16px di tiap sisi. Posisi atas masuk dan keluar lewat atas; posisi bawah lewat bawah.
- Posisi per jenis layar, sama di semua layar app dan di tiga app: desktop `bottom-right`, HP `bottom-center`. Jangan memakai posisi lain di layar tertentu.

## Aturan
- Kalimat memakai kata kerja yang sama dengan tombolnya: "Pindahkan" menghasilkan "dipindahkan".
- Aksi yang bisa dibatalkan selalu menawarkan "Urungkan".
- Tanpa emoji.

## Teks tetap lintas app
- Claude Code (MCP): "Claude Code connected" | "Claude Code tersambung", "Claude Code disconnected" | "Claude Code terputus" (info, sekali per kejadian, tidak saat mencoba sambung ulang).
- DB berubah dari luar dan dimuat ulang: "Project updated outside {App}" | "Project diperbarui di luar {App}" (info).

## Gerak
- Masuk dari bawah dan keluar ke bawah (jalur sama): `opacity` dan `translateY(100%)`, `dur-slow` `ease-out`. Pakai transition, bukan keyframes, agar toast yang dipicu cepat berturut-turut tidak mengulang dari nol.
- Maksimal 3 tampil; hilang sendiri setelah 4 detik. Pengecualian RONA (keputusan user 2026-12-13): toast **error** tidak hilang sendiri, hanya lewat tombol tutup, supaya user HP sempat membaca dan melaporkannya; jenis lain tetap 4 detik. Posisi ditambah `env(safe-area-inset-bottom)`; di HP digeser naik setinggi bilah aksi atau sheet menempel yang sedang terbuka.
- Aksi lewat pintasan keyboard yang sering (sortir 1 sampai 9 di NATA, rating 0 sampai 5) tidak memunculkan toast; umpan baliknya langsung di item dan status bar.
