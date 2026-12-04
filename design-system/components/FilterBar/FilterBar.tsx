import { useState } from "react"
import { Icon, type IconName } from "../../lib/icons.tsx"
import { cssVars } from "../../lib/utils.ts"

export interface FilterBarProps {
  /** Chip yang aktif sejak awal: "3 bintang ke atas", "Dipilih", "Label hijau", "Video". */
  active?: string[]
  /** Jumlah hasil dari 128 file, tampil di kanan. */
  count?: number
}

const CHIPS: Array<{ k: string; icon?: IconName; dot?: string }> = [
  { k: "3 bintang ke atas" },
  { k: "Dipilih", icon: "flag" },
  { k: "Label hijau", dot: "label-green" },
  { k: "Video", icon: "film" }
]

/** Chip filter katalog di atas grid; jumlah hasil selalu di kanan. */
export function FilterBar({ active = ["Dipilih"], count = 42 }: FilterBarProps) {
  const [on, setOn] = useState(active)
  const toggle = (k: string) => setOn(on.includes(k) ? on.filter((x) => x !== k) : [...on, k])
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
