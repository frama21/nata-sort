import { useState } from "react"
import { Icon, STAR, type IconName } from "../../lib/icons.tsx"
import { cssVars } from "../../lib/utils.ts"

export interface FilterBarProps {
  /** Chip yang aktif sejak awal: "3 bintang ke atas", "Dipilih", "Label hijau", "Video". */
  active?: string[]
  /** Jumlah hasil dari 128 file, tampil di kanan. */
  count?: number
  /** Deret ikon langsung untuk Rating, Label, dan Flag (pola NATA) menggantikan chip. */
  inline?: boolean
}

const CHIPS: Array<{ k: string; icon?: IconName; dot?: string }> = [
  { k: "3 bintang ke atas" },
  { k: "Dipilih", icon: "flag-check" },
  { k: "Label hijau", dot: "label-green" },
  { k: "Video", icon: "film" }
]

/** Chip filter katalog di atas grid; jumlah hasil selalu di kanan. */
export function FilterBar({ active = ["Dipilih"], count = 42, inline }: FilterBarProps) {
  const [on, setOn] = useState(active)
  const toggle = (k: string) => setOn(on.includes(k) ? on.filter((x) => x !== k) : [...on, k])
  const [rating, setRating] = useState(3)
  const [flag, setFlag] = useState<"all" | "pick" | "reject" | "none">("all")
  const [labels, setLabels] = useState<string[]>(["green"])
  if (inline) {
    return (
      <div className="cs-filter" role="toolbar" aria-label="Filter">
        <div className="cs-filter-group" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" className="cs-fbtn" data-star="" data-on={String(n <= rating)} aria-checked={n === rating} aria-label={n === 5 ? "5 bintang" : `${n}+ bintang`} onClick={() => setRating(n === rating ? 0 : n)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>
            </button>
          ))}
        </div>
        <div className="cs-filter-group" role="group" aria-label="Label">
          {(["red", "yellow", "green", "blue", "purple"] as const).map((l) => (
            <button key={l} type="button" className="cs-fbtn" aria-pressed={labels.includes(l)} aria-label={`Label ${l}`} onClick={() => setLabels(labels.includes(l) ? labels.filter((x) => x !== l) : [...labels, l])}>
              <span className="cs-label-dot" style={cssVars({ "--dot": `var(--label-${l})` })} />
            </button>
          ))}
        </div>
        <div className="cs-filter-group" role="radiogroup" aria-label="Flag">
          {([["pick", "flag-check", "Dipilih"], ["none", "flag", "Tanpa flag"], ["reject", "flag-x", "Ditolak"]] as const).map(([v, icon, name]) => (
            <button key={v} type="button" role="radio" className="cs-fbtn" aria-checked={flag === v} aria-label={name} title={name} onClick={() => setFlag(flag === v ? "all" : v)}>
              <Icon name={icon} />
            </button>
          ))}
        </div>
        <button type="button" className="cs-chip" aria-pressed={on.includes("Belum disortir")} onClick={() => toggle("Belum disortir")}>Belum disortir</button>
        <span className="cs-filter-count">{count} dari 128</span>
      </div>
    )
  }
  return (
    <div className="cs-filter" role="toolbar" aria-label="Filter">
      {CHIPS.map((c) => (
        <button key={c.k} type="button" className="cs-chip" aria-pressed={on.includes(c.k)} onClick={() => toggle(c.k)}>
          {c.icon && <Icon name={c.icon} />}
          {c.dot && <span className="cs-label-dot" style={cssVars({ "--dot": `var(--${c.dot})` })} />}
          {c.k}
        </button>
      ))}
      <span className="cs-filter-count">{count} dari 128</span>
    </div>
  )
}
