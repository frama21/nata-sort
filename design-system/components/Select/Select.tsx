import { useId } from "react"
import { Field } from "../../lib/Field.tsx"
import { Icon } from "../../lib/icons.tsx"

export interface SelectProps {
  /** Label di atas pemicu. */
  label?: string
  /** Opsi yang sedang terpilih, tampil di pemicu. */
  value: string
}

/** Pemicu pilihan dari daftar lebih dari 4 opsi; daftar terbukanya memakai Menu. */
export function Select({ label, value }: SelectProps) {
  const id = useId()
  return (
    <Field id={id} label={label}>
      <button id={id} type="button" className="cs-select" aria-haspopup="listbox">
        <span>{value}</span>
        <Icon name="chevron" />
      </button>
    </Field>
  )
}
