import { useId } from "react"
import { Icon } from "../../lib/icons.tsx"

export interface SwatchPickerProps {
  /** Nama kelompok (`aria-label`): "Colour", "Channel". */
  label: string
  /** Warna; label aksesibel = nama bila ada, selain itu hex. */
  colors: { value: string; name?: string }[]
  value?: string
  /** Pilihan "Tanpa warna" bergaris miring di awal. */
  none?: boolean
  /** Warna lain lewat pemilih warna sistem (cincin pelangi) di akhir. */
  custom?: boolean
  /** Pipet di awal (pilih warna dari pratinjau). */
  eyedropper?: boolean
  /** Bergulir satu baris (latar KALA); bawaan membungkus. */
  scroll?: boolean
}

/** Pilihan warna: lingkaran 32 px (target 44 px) dalam grup radio. Juga titik band HSL dan kanal kurva. */
export function SwatchPicker({ label, colors, value, none, custom, eyedropper, scroll }: SwatchPickerProps) {
  const name = useId()
  return (
    <fieldset className="cs-swatches" data-scroll={scroll ? "true" : undefined} aria-label={label}>
      {eyedropper && <button type="button" className="cs-sw cs-sw-tool" aria-label="Eyedropper"><Icon name="pipette" /></button>}
      {none && <label className="cs-sw"><input type="radio" name={name} defaultChecked={value === "none"} aria-label="Tanpa warna" /><span className="cs-sw-dot cs-sw-none" /></label>}
      {colors.map((c) => (
        <label key={c.value} className="cs-sw">
          <input type="radio" name={name} defaultChecked={c.value === value} aria-label={c.name ?? c.value} />
          <span className="cs-sw-dot" style={{ background: c.value }} />
        </label>
      ))}
      {custom && <label className="cs-sw"><input type="color" aria-label="Warna lain" className="cs-sw-color" /><span className="cs-sw-dot cs-sw-rainbow" /></label>}
    </fieldset>
  )
}
