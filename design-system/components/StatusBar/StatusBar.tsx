import { Icon } from "../../lib/icons.tsx"

export interface StatusBarProps {
  /** Status simpan di kiri. */
  saved?: string
  /** Hitungan di kanan, berurutan. Teks harus unik (dipakai sebagai key). */
  items?: string[]
}

/** Bilah bawah desktop: status simpan di kiri, hitungan di kanan. */
export function StatusBar({ saved = "Tersimpan", items = ["128 file", "12 terpilih"] }: StatusBarProps) {
  return (
    <footer className="cs-statusbar">
      <span className="cs-row" style={{ gap: 6 }}><Icon name="done" className="cs-tone-success" />{saved}</span>
      <div className="cs-statusbar-end">
        {items.map((t) => <span key={t}>{t}</span>)}
      </div>
    </footer>
  )
}
