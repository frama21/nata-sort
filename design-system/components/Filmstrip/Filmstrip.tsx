import type { App } from "../../lib/apps.ts"
import { cssVars } from "../../lib/utils.ts"

export interface FilmstripProps {
  app?: App
  /** Jumlah item contoh. */
  count?: number
  /** Indeks item yang sedang dilihat. */
  current?: number
}

const TONES = ["#8fa3ad", "#c9b49a", "#9aa7b8", "#b8b1a3", "#a99da8", "#c2c8c0"]

/** Strip thumbnail mendatar di bawah kanvas: klik pindah ke item; item yang sedang dilihat bergaris aksen. */
export function Filmstrip({ app = "rona", count = 12, current = 2 }: FilmstripProps) {
  return (
    <div className="cs-strip" data-app={app} role="listbox" aria-label="Filmstrip" aria-orientation="horizontal">
      {Array.from({ length: count }, (_, i) => (
        <button key={i} type="button" role="option" aria-selected={i === current} className="cs-strip-item" style={cssVars({ "--sw": TONES[i % TONES.length] })} aria-label={`IMG_${String(412 + i).padStart(4, "0")}.CR3`}>
          <span className="cs-strip-img" />
        </button>
      ))}
    </div>
  )
}
