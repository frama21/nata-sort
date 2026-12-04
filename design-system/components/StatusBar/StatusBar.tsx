import { Icon } from "../../lib/icons.tsx"

export interface StatusBarProps {
  /** Status di kiri saat diam, mis. "Tersimpan". */
  saved?: string
  /** Pesan proses yang sedang berjalan ("Menyimpan…", "Menyortir 3 dari 10", "Membaca folder…"). Bila ada, menggantikan `saved` dan memakai spinner. */
  busy?: string
  /** Hitungan di kanan, berurutan. Teks harus unik (dipakai sebagai key). */
  items?: string[]
}

/** Bilah bawah desktop: indikator aktivitas di kiri (diam: centang + "Tersimpan"; sibuk: spinner + pesan), hitungan di kanan. */
export function StatusBar({ saved = "Tersimpan", busy, items = ["128 file", "12 terpilih"] }: StatusBarProps) {
  return (
    <footer className="cs-statusbar">
      <span className="cs-row" role="status" aria-live="polite" style={{ gap: 6 }}>
        {busy ? <span className="cs-spinner" aria-hidden="true" /> : <Icon name="done" className="cs-tone-success" />}
        {busy ?? saved}
      </span>
      <div className="cs-statusbar-end">
        {items.map((t) => <span key={t}>{t}</span>)}
      </div>
    </footer>
  )
}
