import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { APPS, type App } from "../../lib/apps.ts"
import { Icon } from "../../lib/icons.tsx"
import { cssVars } from "../../lib/utils.ts"
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.tsx"

export type Theme = "dark" | "light"

/** Tiga aksen dari logo suite: app, nama warna, token warna. */
const ACCENTS: ReadonlyArray<readonly [App, string, string]> = [["nata", "Teal", "--nata-accent"], ["rona", "Ember", "--rona-accent"], ["kala", "Biru", "--kala-accent"]]

export interface SettingsAppearanceProps {
  /** App pemilik pengaturan: aksen bawaan dan teks petunjuk. */
  app?: App
  /** Tema awal. Tanpa ini dibaca dari `data-theme` target, lalu `dark`. */
  theme?: Theme
  /** Aksen awal. Tanpa ini dibaca dari `data-accent` target, lalu aksen app. */
  accent?: App
  /** Kurangi animasi awal. Tanpa ini dibaca dari `data-reduce-motion` target. */
  reduceMotion?: boolean
  /** Elemen tempat atribut tema, aksen, dan gerak dipasang. Bawaan `<html>`. */
  target?: () => HTMLElement | null
}

/**
 * Pengaturan > Tampilan, sama di tiga app. Disimpan per app (origin berbeda).
 * Atribut awal dipasang di `<html>` sebelum paint oleh skrip boot app; komponen ini hanya mengubahnya setelah user mengganti pilihan.
 */
export function SettingsAppearance({ app = "rona", theme: theme0, accent: accent0, reduceMotion, target }: SettingsAppearanceProps) {
  const getTarget = () => (target ? target() : document.documentElement)
  const root = getTarget()
  const [theme, setTheme] = useState<Theme>(theme0 ?? (root?.getAttribute("data-theme") as Theme | null) ?? "dark")
  const [accent, setAccent] = useState<App>(accent0 ?? (root?.getAttribute("data-accent") as App | null) ?? app)
  const [reduce, setReduce] = useState(reduceMotion ?? root?.getAttribute("data-reduce-motion") === "true")
  const mounted = useRef(false)
  useEffect(() => {
    // atribut awal dipasang skrip boot app, bukan komponen ini
    if (!mounted.current) { mounted.current = true; return }
    const t = getTarget()
    if (!t) return
    t.setAttribute("data-theme", theme)
    t.setAttribute("data-accent", accent)
    if (reduce) t.setAttribute("data-reduce-motion", "true")
    else t.removeAttribute("data-reduce-motion")
    // getTarget sengaja tidak jadi dependensi: hanya pilihan user yang memicu penerapan
  }, [theme, accent, reduce])

  // Panah memindah pilihan aksen dan fokus (pola radiogroup)
  const onSwatchKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = ACCENTS.findIndex((a) => a[0] === accent)
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0
    if (!step) return
    e.preventDefault()
    const n = (i + step + 3) % 3
    setAccent(ACCENTS[n][0])
    e.currentTarget.querySelectorAll("button")[n]?.focus()
  }

  const defaultName = ACCENTS.find((a) => a[0] === app)![1].toLowerCase()
  return (
    <section className="cs-settings" aria-label="Tampilan">
      <div className="cs-setting">
        <div className="cs-setting-text"><span className="cs-label">Tema</span></div>
        <SegmentedControl label="Tema" defaultValue={theme} onChange={(v) => setTheme(v as Theme)} options={[{ value: "dark", label: "Gelap" }, { value: "light", label: "Terang" }]} />
      </div>
      <div className="cs-setting">
        <div className="cs-setting-text">
          <span className="cs-label">Warna aksen</span>
          <span className="cs-hint">{`Bawaan ${APPS[app].name}: ${defaultName}.`}</span>
        </div>
        <div className="cs-swatches" role="radiogroup" aria-label="Warna aksen" onKeyDown={onSwatchKey}>
          {ACCENTS.map(([id, name, token]) => {
            const on = id === accent
            return (
              <button key={id} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} className="cs-swatch" onClick={() => setAccent(id)}>
                <span className="cs-swatch-dot" style={cssVars({ "--sw": `var(${token})` })} />
                {name}
              </button>
            )
          })}
        </div>
      </div>
      <div className="cs-setting">
        <div className="cs-setting-text"><span className="cs-label">Bahasa</span></div>
        <button type="button" className="cs-select" aria-haspopup="listbox" aria-label="Bahasa"><span>Bahasa Indonesia</span><Icon name="chevron" /></button>
      </div>
      <label className="cs-setting" style={{ cursor: "pointer" }}>
        <span className="cs-setting-text">
          <span className="cs-label">Kurangi animasi</span>
          <span className="cs-hint">{`Matikan gerak geser dan skala di ${APPS[app].name}. Fade tetap. Pengaturan perangkat tidak dipakai.`}</span>
        </span>
        <input type="checkbox" role="switch" className="cs-switch" checked={reduce} onChange={(e) => setReduce(e.target.checked)} />
      </label>
    </section>
  )
}
