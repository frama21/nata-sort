import { useId, useState } from "react"
import { cssVars } from "../../lib/utils.ts"

export interface SliderProps {
  /** Nama nilai di kiri atas. */
  label: string
  /** Batas bawah. Bawaan -100 (bipolar, nilai positif diberi tanda +). */
  min?: number
  /** Batas atas. Bawaan 100. */
  max?: number
  /** Nilai awal, juga tujuan klik ganda. Bawaan 0. */
  defaultValue?: number
  /** Satuan di belakang nilai, mis. "%". */
  unit?: string
  /** Petunjuk singkat: label bergaris bawah titik-titik, petunjuk tampil lewat Tooltip. */
  hint?: string
}

/** Pengatur nilai kontinu dengan nilai tabular di kanan; klik ganda mengembalikan ke nilai awal. */
export function Slider({ label, min = -100, max = 100, defaultValue = 0, unit = "", hint }: SliderProps) {
  const id = useId()
  const [value, setValue] = useState(defaultValue)
  // Bipolar (min < 0 < max): isian dari titik nol, bukan dari kiri.
  const pct = (v: number) => ((v - min) / (max - min)) * 100
  const zero = min < 0 && max > 0 ? pct(0) : 0
  const from = Math.min(zero, pct(value)), to = Math.max(zero, pct(value))
  const shown = `${value > 0 && min < 0 ? "+" : ""}${value}${unit}`
  return (
    <div className="cs-slider">
      <label htmlFor={id} className={hint ? "cs-label cs-label-hint" : "cs-label"} title={hint}>{label}</label>
      <output htmlFor={id} className="cs-slider-value">{shown}</output>
      <input
        id={id}
        type="range"
        className="cs-range"
        min={min}
        max={max}
        value={value}
        style={cssVars({ "--from": `${from}%`, "--to": `${to}%` })}
        onChange={(e) => setValue(Number(e.target.value))}
        onDoubleClick={() => setValue(defaultValue)}
      />
    </div>
  )
}
