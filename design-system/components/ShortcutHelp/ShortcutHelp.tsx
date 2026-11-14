import { Kbd } from "../Kbd/Kbd.tsx"

export interface Shortcut {
  /** Tombol; dua tombol berarti rentang ("1" sampai "9"). */
  keys: string[]
  /** Apa yang dilakukan pintasan. */
  label: string
}

export interface ShortcutHelpProps {
  /** Maksimal 6 pintasan paling penting untuk layar itu. */
  items: Shortcut[]
}

/** Legenda pintasan di bawah kanvas, hanya untuk pointer halus. */
export function ShortcutHelp({ items }: ShortcutHelpProps) {
  return (
    <div className="cs-keys" role="note" aria-label="Pintasan">
      {items.map((it, i) => (
        <span key={i} className="cs-key">
          {it.keys.map((k, j) => <Kbd key={j}>{k}</Kbd>)}
          <span>{it.label}</span>
        </span>
      ))}
    </div>
  )
}
