import { useState } from "react"
import type { LabelColor } from "../../lib/apps.ts"
import { isHexColor } from "../../lib/color.ts"
import { Icon, STAR } from "../../lib/icons.tsx"
import { cssVars } from "../../lib/utils.ts"

export type CatalogFlag = "pick" | "reject"

export interface CatalogMarksProps {
  /** Rating awal 0 sampai 5 bintang. */
  rating?: number
  /** Label: salah satu dari lima preset (token `label-*`) atau warna custom `#rrggbb`. */
  label?: LabelColor
  /** Flag: Dipilih atau Ditolak, selalu dengan ikon dan kata. */
  flag?: CatalogFlag
  /** Bintang bisa diklik (radiogroup); klik bintang yang sama mengosongkan. */
  editable?: boolean
}

const Star = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>

/** Rating, label warna, dan flag dari `.creative-suite.json`, tampil sama di tiga app. */
export function CatalogMarks({ rating = 0, label, flag, editable }: CatalogMarksProps) {
  const [r, setR] = useState(rating)
  return (
    <span className="cs-marks">
      <span className="cs-stars" role={editable ? "radiogroup" : "img"} aria-label={`Rating ${r} dari 5`}>
        {[1, 2, 3, 4, 5].map((n) => editable
          ? <button key={n} type="button" role="radio" aria-checked={n === r} aria-label={`${n} bintang`} className="cs-star" data-on={String(n <= r)} onClick={() => setR(n === r ? 0 : n)}><Star /></button>
          : <span key={n} className="cs-star" data-on={String(n <= r)}><Star /></span>)}
      </span>
      {label && <span className="cs-label-dot" data-custom={isHexColor(label) ? "" : undefined} style={cssVars({ "--dot": isHexColor(label) ? label : `var(--label-${label})` })} role="img" aria-label={`Label ${label}`} />}
      {flag === "pick" && <span className="cs-flag cs-flag-pick"><Icon name="flag-check" />Dipilih</span>}
      {flag === "reject" && <span className="cs-flag cs-flag-reject"><Icon name="flag-x" />Ditolak</span>}
    </span>
  )
}
