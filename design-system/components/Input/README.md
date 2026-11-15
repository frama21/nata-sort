# Input

Isian teks satu baris dengan label, hint, dan pesan error.

## Props
`label`, `hint`, `error`, `prependIcon`, `prependInnerIcon`, `appendInnerIcon`, `appendIcon`, `loading`, plus atribut `<input>` biasa.

## Ikon dan loading
- **Dalam kotak** (`prependInnerIcon`, `appendInnerIcon`): di kiri dan kanan teks, di dalam batas field. Ikon 16px, warna `fg-muted`, jarak 8px ke teks. Pakai untuk menandai jenis isian (kaca pembesar pada pencarian, folder pada nama folder).
- **Luar kotak** (`prependIcon`, `appendIcon`): di luar batas, sebelum dan sesudah field, sejajar vertikal dengan kotak (bukan dengan label atau hint), jarak 8px. Pakai untuk penanda yang berdiri sendiri.
- **Loading**: spinner 16px menggantikan ikon kanan-dalam selama proses (mis. mencari), dan `aria-busy` menyala. Teks tetap bisa diketik. Kosongkan `loading` begitu hasil tiba.
- Ikon di sini hanya penanda dan disembunyikan dari pembaca layar. Aksi yang bisa ditekan (hapus isian, tampilkan sandi) memakai Button `icon` `plain` di sebelah field, bukan ikon ini.
- Cincin fokus dan batas error mengikuti kotak seluruhnya, bukan elemen `<input>` di dalamnya. Nonaktif memudarkan seluruh kotak.

## Aturan
- Label selalu terlihat di atas field. Placeholder hanya contoh, bukan pengganti label.
- Pesan error menyebut apa yang salah dan cara memperbaikinya, tanpa minta maaf.
