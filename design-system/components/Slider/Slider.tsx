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
}

/** Pengatur nilai kontinu dengan nilai tabular di kanan; klik ganda mengembalikan ke nilai awal. */
export function Slider({ label, min = -100, max = 100, defaultValue = 0, unit = "" }: SliderProps) {
  const id = useId()
  const [value, setValue] = useState(defaultValue)
  const fill = ((value - min) / (max - min)) * 100
  const shown = `${value > 0 && min < 0 ? "+" : ""}${value}${unit}`
  return (
    <div className="cs-slider">
      <label htmlFor={id} className="cs-label">{label}</label>
      <output htmlFor={id} className="cs-slider-value">{shown}</output>
      <input
        id={id}
        type="range"
        className="cs-range"
        min={min}
        max={max}
        value={value}
        style={cssVars({ "--fill": `${fill}%` })}
        onChange={(e) => setValue(Number(e.target.value))}
        onDoubleClick={() => setValue(defaultValue)}
      />
    </div>
  )
}
