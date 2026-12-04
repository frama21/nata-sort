# Select

Pilihan dari daftar lebih dari 4 opsi. Daftar terbuka memakai Menu.

## Ikon dan loading
`prependIcon` dan `appendIcon` di luar kotak (sejajar dengan kotak, bukan label atau hint), `prependInnerIcon` dan `appendInnerIcon` di dalam kotak, `loading` untuk spinner. Pola dan ukurannya sama dengan Input: ikon 16px `fg-muted` hanya penanda dan disembunyikan dari pembaca layar; aksi yang bisa ditekan memakai Button `icon` di sebelah field. Selama `loading`, spinner menggantikan ikon kanan-dalam dan `aria-busy` menyala.
- Panah kanan-dalam adalah bawaan `appendInnerIcon="chevron"`; jangan dihapus karena penanda bahwa pemicu membuka daftar.
