import { Icon, type IconName } from "../../lib/icons.tsx"

export interface ActionBarItem { icon: IconName; label: string; primary?: boolean }

export interface ActionBarProps {
  /** 2 sampai 4 aksi; paling banyak satu `primary`. */
  items?: ActionBarItem[]
}

/** Bilah aksi bawah HP: ikon di atas label, menempel di dasar layar dengan safe-area. */
export function ActionBar({ items = [{ icon: "prev", label: "Sebelumnya" }, { icon: "folder", label: "Sortir", primary: true }, { icon: "next", label: "Berikutnya" }] }: ActionBarProps) {
  return (
    <nav className="cs-actionbar" aria-label="Aksi">
      {items.map((it) => (
        <button key={it.label} type="button" className="cs-actionbar-item" data-primary={it.primary ? "true" : undefined}>
          <Icon name={it.icon} />
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  )
}
