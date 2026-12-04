import { useId } from "react"
import { Field, InnerIcon, OuterIcons } from "../../lib/Field.tsx"
import type { IconName } from "../../lib/icons.tsx"

export interface SelectProps {
  /** Label di atas pemicu. */
  label?: string
  /** Opsi yang sedang terpilih, tampil di pemicu. */
  value: string
  /** Ikon penanda di luar kotak, sebelum pemicu. */
  prependIcon?: IconName
  /** Ikon penanda di dalam pemicu, di kiri teks. */
  prependInnerIcon?: IconName
  /** Ikon di kanan dalam pemicu. Bawaan `chevron`; digantikan spinner selama `loading`. */
  appendInnerIcon?: IconName
  /** Ikon penanda di luar kotak, setelah pemicu. */
  appendIcon?: IconName
  /** Daftar opsi sedang dimuat: spinner menggantikan panah dan `aria-busy` menyala. */
  loading?: boolean
  /** Menonaktifkan pemicu. */
  disabled?: boolean
}

/** Pemicu pilihan dari daftar lebih dari 4 opsi; daftar terbukanya memakai Menu. */
export function Select({ label, value, prependIcon, prependInnerIcon, appendInnerIcon = "chevron", appendIcon, loading, disabled }: SelectProps) {
  const id = useId()
  return (
    <Field id={id} label={label}>
      <OuterIcons prepend={prependIcon} append={appendIcon}>
        <button id={id} type="button" className="cs-select" aria-haspopup="listbox" disabled={disabled} aria-busy={loading ? true : undefined}>
          <InnerIcon name={prependInnerIcon} />
          <span className="cs-select-value">{value}</span>
          <InnerIcon name={appendInnerIcon} loading={loading} />
        </button>
      </OuterIcons>
    </Field>
  )
}
