import { Fragment, type ReactNode } from "react"
import { Kbd } from "../Kbd/Kbd.tsx"

export interface Shortcut {
  /** Tombol yang ditekan bersamaan, urut: `["Shift", "1"]`. `"Mod"` tampil Ctrl di Windows dan Linux, ⌘ di Mac. */
  keys: string[]
  /** Ujung rentang: `keys` `["Shift","1"]` dengan `to` `["5"]` tampil "Shift + 1 sampai 5". */
  to?: string[]
  /** Tombol alternatif untuk aksi yang sama: tampil "atau" setelah `keys`. */
  or?: string[]
  /** Apa yang dilakukan pintasan, kata kerja di depan ("Pindahkan ke folder"). */
  label: string
  /** Keterangan satu kalimat di bawah label; hanya di panel. */
  description?: string
}

export interface ShortcutGroup {
  /** Nama kelompok ("Sortir", "Rating dan label", "Umum"). */
  title: string
  items: Shortcut[]
}

export interface ShortcutHelpProps {
  /** Legenda ringkas di bawah kanvas: maksimal 6 pintasan paling penting untuk layar itu. */
  items?: Shortcut[]
  /** Panduan lengkap berkelompok (dialog atau Pengaturan). Bila ada, `items` diabaikan. */
  groups?: ShortcutGroup[]
  /** Judul panduan; hanya di panel. */
  title?: string
  /** Kalimat di bawah judul, mis. cara membuka panduan; hanya di panel. */
  hint?: string
}

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
const keyName = (k: string) => (k === "Mod" ? (isMac() ? "⌘" : "Ctrl") : k)

/** Satu kombinasi: tombol dipisah tanda tambah yang redup. */
function Combo({ keys }: { keys: string[] }): ReactNode {
  return (
    <span className="cs-sh-combo">
      {keys.map((k, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="cs-sh-plus" aria-hidden="true">+</span>}
          <Kbd>{keyName(k)}</Kbd>
        </Fragment>
      ))}
    </span>
  )
}

/** Semua tombol satu pintasan: kombinasi, lalu "sampai" atau "atau" bila ada. */
function Keys({ it, compact }: { it: Shortcut; compact?: boolean }): ReactNode {
  return (
    <span className="cs-sh-keys">
      <Combo keys={it.keys} />
      {it.to && <><span className="cs-sh-word">{compact ? "–" : "sampai"}</span><Combo keys={it.to} /></>}
      {it.or && <><span className="cs-sh-word">atau</span><Combo keys={it.or} /></>}
    </span>
  )
}

/**
 * Pintasan keyboard, dua bentuk. `items`: legenda ringkas di bawah kanvas (pointer halus saja).
 * `groups`: panduan lengkap berkelompok, nama aksi di kiri dan tombol di kanan, untuk dialog atau Pengaturan.
 */
export function ShortcutHelp({ items = [], groups, title, hint }: ShortcutHelpProps) {
  if (groups) {
    return (
      <section className="cs-sh" aria-label={title ?? "Pintasan keyboard"}>
        {(title || hint) && (
          <header className="cs-sh-head">
            {title && <h2 className="cs-sh-title">{title}</h2>}
            {hint && <p className="cs-sh-hint">{hint}</p>}
          </header>
        )}
        <div className="cs-sh-groups">
          {groups.map((g) => (
            <section key={g.title} className="cs-sh-group" aria-label={g.title}>
              <h3 className="cs-sh-group-title">{g.title}</h3>
              <ul className="cs-sh-list">
                {g.items.map((it) => (
                  <li key={it.label} className="cs-sh-row">
                    <span className="cs-sh-text">
                      <span className="cs-sh-label">{it.label}</span>
                      {it.description && <span className="cs-sh-desc">{it.description}</span>}
                    </span>
                    <Keys it={it} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    )
  }
  return (
    <div className="cs-keys cs-sh-bar" role="note" aria-label="Pintasan">
      {items.map((it) => (
        <span key={it.label} className="cs-key"><Keys it={it} compact /><span>{it.label}</span></span>
      ))}
    </div>
  )
}
