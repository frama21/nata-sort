# SettingsDialog

Pengaturan app: dialog dengan daftar bagian di kiri dan isi di kanan. Sama di tiga app.

## Susunan
- Judul "Pengaturan" di kiri atas, tombol tutup (`text`, `small`, ikon `x`) di kanan atas.
- Daftar bagian di kiri, lebar 176px, garis pemisah tipis ke isi. Item setinggi kontrol (40px), teks rata kiri. Item terpilih berlatar `surface-3` dengan teks `fg`; item lain `fg-muted`. Hover hanya di pointer halus.
- Isi di kanan: tiap baris pengaturan dipisah garis `border`; nama di kiri, nilai atau kontrol di kanan.
- Lebar maksimum 720px; tinggi isi tetap sekitar 288px supaya dialog tidak melompat saat ganti bagian.

## Bagian
Bagian dan urutannya sama di tiga app: **Tentang, Tampilan, Pintasan** (hanya bila app punya panduan pintasan), **Performa, Penyimpanan, MCP** (hanya di perangkat dengan pointer halus), **Perubahan**. App membuang bagian yang tidak punya isi (NATA tanpa Performa dan Penyimpanan), tidak mengubah urutan. Judul tab EN: About, Appearance, Shortcuts, Performance, Storage, MCP, Changelog (bukan "Changes"). Isi dialog bergulir sendiri (tinggi dialog tetap sekitar 408px) supaya tidak melompat saat ganti bagian.
- **Tentang**: Aplikasi, Versi, Format database sebagai `KeyValue`; garis; status project ("Belum ada yang dibuka." bila kosong); garis; satu kalimat privasi ("berjalan sepenuhnya di browser kamu") dan satu kalimat penjelasnya; lalu tombol opsional **Salin info diagnostik** (`outlined`, `small`, ikon salin) yang menyalin versi, browser, dan status penyimpanan ke papan klip dengan Toast "Info diagnostik disalin". Tidak di menu Bantuan.
- **Pintasan**: panduan ShortcutHelp berkelompok (`shortcuts`), tanpa tambahan lain.
- **Tampilan** (urut): **Bahasa** (select di kanan, petunjuk "Berlaku langsung, tanpa muat ulang."), garis; **Tema** (segmented dengan ikon matahari "Terang" dan bulan "Gelap"); **Warna aksen** (urutan tetap teal, ember, biru, sama di semua app, bukan warna app sendiri dulu; lingkaran 28px, tiga warna logo suite, yang terpilih bercentang dan bercincin; petunjuk "Mewarnai cincin pilihan, baris aktif di sidebar, dan target seret"); **Kurangi animasi** (switch di kanan dengan petunjuk).
- **Performa**: tiap pengaturan ditumpuk: label, kontrol, petunjuk 12px di bawahnya. Select yang belum bisa dipakai tampil `disabled` dengan petunjuk cara membukanya. Status dukungan perangkat memakai petunjuk hijau (`success`). Switch memakai baris kiri-kanan dengan garis pemisah. Ditutup tombol "Atur ulang ke bawaan" (`small`, outlined) dan petunjuk apa saja yang dikembalikan. Isinya milik app, dikirim lewat `content.performa`; contoh bawaan adalah milik RONA.
- **Penyimpanan**: aksi penyimpanan milik app (mis. RONA "Tulis sidecar (JSON+XMP)") sebagai Button `outlined` `small` di bawah daftar, masing-masing dengan petunjuk 12 px; lalu `KeyValue` berisi jenis penyimpanan, Penyimpanan permanen (Diizinkan atau Belum diizinkan), dan jumlah Project. Bila belum permanen tampil peringatan kuning (`warning`): "Tanpa penyimpanan permanen, browser bisa menghapus data project saat penyimpanan penuh."
- **MCP** (judul tab "MCP" di EN dan ID, lihat Fondasi/MCP): baris kiri-kanan dengan garis pemisah. **Bahasa universal:** semua teks di bagian ini (dan toast sambung/putus, langkah Suite workflow, label history yang dibuat lewat MCP) menyebut "AI agent", tidak pernah nama produk tertentu (Claude Code, Cursor, dan lain-lain), karena user bisa memakai agent apa pun yang mendukung MCP. Satu-satunya pengecualian: daftar "Cara memakai per agent" di bawah, yang menamai agent satu per satu dengan berkas konfigurasinya, selalu beberapa sekaligus dan tidak pernah satu agent sebagai satu-satunya.
  - **Allow AI agents to control {App}** | "Izinkan AI agent mengendalikan {App}": Switch di kanan, mati secara bawaan; petunjuk 12 px "The AI agent connects to this tab on this computer only. Nothing leaves your device." | "AI agent tersambung ke tab ini di komputer ini saja. Tidak ada yang keluar dari perangkatmu."
  - **Status** sebagai `KeyValue`: "Off" | "Mati", "Waiting for an AI agent" | "Menunggu AI agent" (dengan Spinner kecil), "Connected" | "Tersambung" (petunjuk hijau `success`), "Another tab is connected" | "Tab lain sudah tersambung" (`warning`).
  - **Port**: NumberField `small` (1024-65535, bawaan port app), petunjuk "Change only if the MCP server uses another port." | "Ubah hanya bila server MCP memakai port lain."
  - **Connect an AI agent** | "Hubungkan ke AI agent": bagian terakhir, di bawah Port dengan garis pemisah, ditumpuk (judul 14 px 500, petunjuk 12 px, lalu isi). Menggantikan kalimat cara memakai yang lama.
    - Petunjuk: "Works with any AI agent that supports MCP. Needs Node 24 on this computer." | "Bisa dengan AI agent apa pun yang mendukung MCP. Butuh Node 24 di komputer ini."
    - Tiga langkah bernomor (`<ol>`, 14 px `fg-muted`, angka biasa "1.", jarak antar langkah 8 px):
      1. "Add the {app} server to your AI agent's MCP config." | "Tambahkan server {app} ke konfigurasi MCP AI agent kamu."
      2. "Turn on the switch above and open a project here." | "Nyalakan switch di atas dan buka project di sini."
      3. "Ask the agent, for example: “{contoh}”" | "Minta agent, misalnya: “{contoh}”". Contoh tetap bahasa Inggris (prompt): NATA "Sort every photo rated 4 or more into a folder called Picks", RONA "Apply the Warm preset to the picks and export them as JPEG next to the originals", KALA "Make a rough cut from the exported photos, 3 seconds each, and export 1080p".
    - Blok konfigurasi: hanya ada di dalam tiap bagian "Cara memakai per agent" di bawah; langkah 1 tidak punya blok sendiri (blok umum di langkah 1 dihapus 2026-12-13, isinya sama dengan bagian `mcpServers`, yang terbuka secara bawaan). `<pre>` mono 12 px, latar `surface-2`, garis `border`, radius `md`, padding 12 px, gulir mendatar (tidak dibungkus), `dir="ltr"`. Tombol salin di pojok kanan atas blok: Button `text` `small` ikon salin saja, Toast success "Config copied" | "Konfigurasi disalin". Isinya dibuat otomatis, tanpa path yang ditulis tangan (JSON, indentasi 2 spasi):
      - **Produksi** (origin app bukan localhost): server diambil dari route `/mcp` di alamat app itu sendiri lewat `npx`. `{origin}` = `location.origin`.
        ```json
        {
          "mcpServers": {
            "{app}": {
              "command": "npx",
              "args": ["-y", "{origin}/mcp"]
            }
          }
        }
        ```
      - **Satu bentuk saja, juga di dev:** `"command": "npx"`, `"args": ["-y", "{location.origin}/mcp"]`. Tidak ada path ke repo atau ke `mcp/server.ts` di Settings. Server dev Vite menyajikan `/mcp` lewat `lib/mcp-dev-route.ts` (plugin `mcpDevRoute(root, langkah-pack app)`): setiap permintaan menjalankan langkah pack yang sama dengan `pnpm build` lalu menyajikan `dist/mcp` tanpa cache, jadi isi `/mcp` di dev sama dengan produksi. Peluncur menerima `http://localhost` dan `http://127.0.0.1`.
      - Bila Port di atas bukan port bawaan, tambah `"env": { "{APP}_MCP_PORT": "<port>" }` setelah `args`, jadi konfigurasi yang disalin selalu cocok dengan port tab.
      - **Cara memakai per agent** (di langkah 1, di bawah kalimat langkah): petunjuk 12 px `fg-muted` "Where to put it depends on your agent. Pick yours and copy its config:" | "Letaknya tergantung agent kamu. Pilih agent kamu, lalu salin konfigurasinya:". Lalu AccordionSection (README Accordion) per **format konfigurasi**, bukan per agent: agent yang konfigurasinya sama persis digabung dalam satu bagian agar daftar pendek. Bagian pertama (`mcpServers`) terbuka secara bawaan, yang lain tertutup, padding samping 0 (sudah di dalam isi dialog). Judul = nama agent di bagian itu dipisah koma (boleh turun baris), ringkasan di kanan (13 px `fg-muted`, hanya saat tertutup) = nama format untuk bagian gabungan (`mcpServers`) atau berkas konfigurasinya untuk bagian satu agent. Isi bagian satu agent: satu kalimat cara memakai (14 px `fg-muted`, `code` untuk path dan perintah). Isi bagian gabungan: daftar (`<ul>`, jarak 6 px) satu butir per agent, nama agent 14 px 500 `fg` lalu titik dua dan kalimat cara memakainya. Di bawahnya blok konfigurasi dalam format bagian itu, dengan tombol salin sendiri (`aria-label` "Copy config for {agent}" | "Salin konfigurasi untuk {agent}", `{agent}` = judul bagian; Toast "Config copied" | "Konfigurasi disalin"). `{origin}` dan env port seperti contoh JSON di atas. Tiga bagian, urutan dan isi (EN | ID):
        - **Bagian `mcpServers`** (Claude Code, Claude Desktop, Cursor, Windsurf, Gemini CLI), isi blok = contoh JSON `mcpServers` di atas:
          - **Claude Code**, `.mcp.json`: "Save it as `.mcp.json` in the folder where you start Claude Code, then run `/mcp` to check that {app} is connected." | "Simpan sebagai `.mcp.json` di folder tempat kamu menjalankan Claude Code, lalu jalankan `/mcp` untuk memastikan {app} tersambung."
          - **Claude Desktop**, `claude_desktop_config.json`: "Open Settings > Developer > Edit Config, add the {app} entry under `mcpServers`, then restart Claude Desktop." | "Buka Settings > Developer > Edit Config, tambahkan entri {app} di bawah `mcpServers`, lalu mulai ulang Claude Desktop."
          - **Cursor**, `~/.cursor/mcp.json`: "Add it to `~/.cursor/mcp.json` (every project) or `.cursor/mcp.json` (one project), then turn {app} on in Cursor's MCP settings." | "Tambahkan ke `~/.cursor/mcp.json` (semua project) atau `.cursor/mcp.json` (satu project), lalu nyalakan {app} di pengaturan MCP Cursor."
          - **Windsurf**, `~/.codeium/windsurf/mcp_config.json`: "Add it to `~/.codeium/windsurf/mcp_config.json`, then refresh the MCP servers in Cascade." | "Tambahkan ke `~/.codeium/windsurf/mcp_config.json`, lalu muat ulang server MCP di Cascade."
          - **Gemini CLI**, `~/.gemini/settings.json`: "Add the `mcpServers` part to `~/.gemini/settings.json` (or `.gemini/settings.json` in a project), then run `/mcp` to check." | "Tambahkan bagian `mcpServers` ke `~/.gemini/settings.json` (atau `.gemini/settings.json` di project), lalu jalankan `/mcp` untuk memeriksa."
        - **Bagian VS Code**, ringkasan `.vscode/mcp.json`: "Save it as `.vscode/mcp.json` in your workspace, start the server from that file, then use agent mode in Chat." | "Simpan sebagai `.vscode/mcp.json` di workspace kamu, jalankan server dari berkas itu, lalu pakai mode agent di Chat." Isi: `{ "servers": { "{app}": { "type": "stdio", "command": "npx", "args": ["-y", "{origin}/mcp"] } } }` (env: `"env": { "{APP}_MCP_PORT": "<port>" }`).
        - **Bagian Codex CLI**, ringkasan `~/.codex/config.toml`: "Add it to `~/.codex/config.toml`, then run `/mcp` in Codex to check that {app} is listed." | "Tambahkan ke `~/.codex/config.toml`, lalu jalankan `/mcp` di Codex untuk memastikan {app} ada di daftar." Isi: `[mcp_servers.{app}]` lalu `command = "npx"`, `args = ["-y", "{origin}/mcp"]` (env: `env = { {APP}_MCP_PORT = "<port>" }`).
        - Agent baru dengan format yang sudah ada masuk ke bagian format itu; format baru jadi bagian baru. Ditambah di sini dulu, lalu di tiga app sekaligus. Nama agent hanya muncul di bagian ini (pengecualian bahasa universal di atas), selalu sebagai daftar beberapa agent.
      - Route `/mcp`: `pnpm build` juga membuat file `dist/mcp` (tanpa ekstensi, isinya tarball npm): satu file JS hasil bundle `mcp/server.ts` beserta kode app dan dependensinya (tanpa dependensi yang perlu dipasang), `package.json` dengan `bin`, versi app, dan `engines.node` `>=24`. Semua yang perlu diunduh untuk MCP hanya lewat `/mcp`; tidak ada URL lain. Hosting menyajikan `/mcp` dengan `Cache-Control: no-cache` (Firebase `headers`, nginx), dan file ini tidak masuk precache service worker. `npx` menyimpan salinan pertama selamanya (cache-nya berdasarkan spec, yang tidak berubah), jadi `bin` paket adalah peluncur bersama `lib/mcp-launcher.mjs`: setiap mulai ia mengunduh `/mcp` lagi, mengambil `package/server.mjs` dari tarball, menyimpannya sebagai salinan terakhir, lalu menjalankannya; bila app tidak bisa dihubungi, salinan terakhir yang dipakai. Jadi setelah app di-deploy ulang, konfigurasi tidak perlu disalin ulang. Isi tarball: `package.json` (`name` `{app}-mcp`, `bin` ke `launcher.mjs`), `launcher.mjs` (salinan `lib/mcp-launcher.mjs`), dan `server.mjs` (bundle yang langsung berjalan saat di-import, tanpa file lain di sampingnya). Cek: `pnpm mcp-launcher`.
      - Tidak ada server MCP jarak jauh: server selalu berjalan di komputer user dan tab tersambung ke `127.0.0.1`, jadi tidak ada data yang keluar dari perangkat.
      `{app}` = `nata` | `rona` | `kala`, `{repo}` = `nata-sort` | `rona-photo` | `kala-video`.
  - Tersambung dan terputus memunculkan Toast info (lihat README Toast); aksi yang dijalankan AI agent tidak memunculkan toast per aksi selain yang sudah dimunculkan aksi itu di UI.
- **Perubahan**: garis waktu rilis, terbaru di atas. Tiap rilis: titik di garis (aksen untuk yang terbaru, abu untuk lainnya), versi dengan "v", tanggal, badge "Terbaru", ringkasan; lalu kelompok per jenis (Ditambah, Diubah, Diperbaiki) dengan badge, butirnya berawalan frasa tebal. Label badge sentence case, bukan huruf kapital.

## Teks tetap (EN | ID)
- Language "Applies immediately; no reload." | "Berlaku langsung, tanpa muat ulang." Theme "Light, Dark" | "Terang, Gelap". **Accent color** (ejaan US) | "Warna aksen"; petunjuk di BAWAH lingkaran: "Tints selection rings, the active sidebar row, and drop targets." | "Mewarnai cincin pilihan, baris aktif di sidebar, dan target seret." **Reduce animations** | "Kurangi animasi" (bukan "Reduce motion"); **Show shortcut hints** | "Tampilkan petunjuk pintasan".
- Baris Tentang tanpa garis di antara baris satu kelompok; garis hanya antar kelompok. Judul dialog rata kiri juga di HP; tombol tutup di kanan.

## Tampilan: penerapan di app
- Tidak ada opsi tema ikuti sistem. Pengaturan reduce motion perangkat tidak dipakai; yang berlaku hanya switch ini (kecuali RONA, yang juga mengikuti pengaturan perangkat; fitur lama yang dipertahankan).
- Nilai `data-accent` boleh memakai nama internal app selama tiga warna dan urutannya sama (RONA: `teal`, `ember` bawaan tanpa atribut, `blue`; NATA dan KALA: `nata`, `rona`, `kala`). App boleh menambah satu kalimat yang menyebut aksen bawaannya di petunjuk Warna aksen (KALA: "Default is the KALA blue.").
- Bentuk SelectionMark tetap bentuk app; hanya warnanya yang ikut aksen.
- Simpan per app (origin berbeda): `theme`, `accent`, `reduceMotion`, bahasa.
- Pasang `data-theme`, `data-accent`, dan `data-reduce-motion` di `<html>` sebelum paint lewat skrip kecil dari origin app sendiri (mis. `/boot-prefs.js`), karena CSP melarang skrip inline. Ini juga mencegah kilatan tema.
- Perbarui `<meta name="theme-color">` dari skrip yang sama setiap tema berganti, dengan warna `surface-1` tema aktif.
- Lewat prop `target`, atribut dapat dipasang di elemen lain selain `<html>`. Story di Storybook memakai ini agar hanya bingkai story yang berubah.

## Keyboard
- Daftar adalah tablist vertikal: panah atas dan bawah memindah bagian dan fokus, Home dan End ke ujung. Hanya item terpilih yang bisa di-Tab.
- Fokus awal di item terpilih. Escape menutup dialog; fokus kembali ke pemicu.

## HP
- Di bawah 640px daftar menjadi satu baris tab mendatar di atas isi (dapat digulir, tanpa bar gulir wajib). Panah kiri dan kanan ikut berlaku.
- Dialog tampil sebagai sheet penuh lebar di bawah; ikuti aturan Dialog untuk sheet. Bagian Tampilan wajib muat tanpa gulir mendatar.
- Pengecualian RONA (DD-06, keputusan user 2026-12-13): di HP tetap dialog di tengah, tinggi tetap (bukan mengikuti isi) dan isi bergulir sendiri, sehingga tombol terakhir tidak terpotong. Dialog lain RONA tetap sheet bawah.

## Teks
- Sentence case dan "kamu" di bahasa Indonesia. Judul bagian sama di tiga app.
