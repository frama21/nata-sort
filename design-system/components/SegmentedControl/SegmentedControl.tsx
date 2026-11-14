import { useState } from "react"
import { Icon, type IconName } from "../../lib/icons.tsx"
import { useIndicator } from "../../lib/utils.ts"

export interface SegmentedOption {
  value: string
  label: string
  icon?: IconName
}

export interface SegmentedControlProps {
  /** Nama grup untuk pembaca layar (`aria-label`). */
  label: string
  /** 2 sampai 4 opsi yang saling eksklusif. Lebih dari itu pakai Select. */
  options: SegmentedOption[]
  /** Opsi terpilih saat pertama tampil. Bawaan: opsi pertama. */
  defaultValue?: string
  /** Dipanggil dengan `value` opsi yang dipilih. */
  onChange?: (value: string) => void
}

/** Pilihan 2 sampai 4 opsi dengan latar terpilih yang bergeser. */
export function SegmentedControl({ label, options, defaultValue, onChange }: SegmentedControlProps) {
  const [value, setValue] = useState(defaultValue ?? options[0]?.value ?? "")
  const [box, ink] = useIndicator<HTMLDivElement, HTMLSpanElement>(value)
  return (
    <div ref={box} className="cs-seg" role="group" aria-label={label}>
      <span ref={ink} className="cs-seg-thumb" aria-hidden="true" />
      {options.map((o) => (
        <button
          key={o.value}
          data-key={o.value}
          type="button"
          className="cs-seg-item"
          aria-pressed={o.value === value}
          onClick={() => { setValue(o.value); onChange?.(o.value) }}
        >
          {o.icon && <Icon name={o.icon} />}
          {o.label}
        </button>
      ))}
    </div>
  )
}
