# NumberField

Isian angka dengan satuan, rata kanan, angka tabular.

## Aturan
- Satuan selalu tampil di sisi kanan (px, %, dtk, fps).
- Desimal mengikuti bahasa UI (koma di ID).

## Ikon dan loading
`prependIcon` dan `appendIcon` di luar kotak (sejajar dengan kotak, bukan label atau hint), `prependInnerIcon` dan `appendInnerIcon` di dalam kotak, `loading` untuk spinner. Pola dan ukurannya sama dengan Input: ikon 16px `fg-muted` hanya penanda dan disembunyikan dari pembaca layar; aksi yang bisa ditekan memakai Button `icon` di sebelah field. Selama `loading`, spinner menggantikan ikon kanan-dalam dan `aria-busy` menyala.
- Ikon kanan-dalam berada di antara angka dan satuan; satuan tetap paling kanan.
