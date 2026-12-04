import { useId } from "react"
import { Field, InnerIcon, OuterIcons } from "../../lib/Field.tsx"
import type { IconName } from "../../lib/icons.tsx"
import { cx } from "../../lib/utils.ts"

export interface NumberFieldProps {
  /** Label di atas field. */
  label?: string
  /** Petunjuk singkat di bawah field. */
  hint?: string
  /** Nilai awal sebagai teks, desimal memakai koma (mis. "4,0"). */
  defaultValue?: string
  /** Satuan di sisi kanan: px, %, dtk, fps. */
  unit?: string
  /** Ikon penanda di luar kotak, sebelum field. */
  prependIcon?: IconName
  /** Ikon penanda di dalam kotak, di kiri angka. */
  prependInnerIcon?: IconName
  /** Ikon penanda di dalam kotak, di kanan angka (sebelum satuan). Digantikan spinner selama `loading`. */
  appendInnerIcon?: IconName
  /** Ikon penanda di luar kotak, setelah satuan. */
  appendIcon?: IconName
  /** Nilai sedang dihitung atau dimuat: spinner di kanan angka dan `aria-busy`. */
  loading?: boolean
  /** Menonaktifkan field. */
  disabled?: boolean
}

/** Isian angka dengan satuan, rata kanan, angka tabular; ikon di luar dan dalam kotak serta loading seperti Input. */
export function NumberField({ label, hint, defaultValue, unit, prependIcon, prependInnerIcon, appendInnerIcon, appendIcon, loading, disabled }: NumberFieldProps) {
  const id = useId()
  const inner = prependInnerIcon || appendInnerIcon || loading
  const input = (
    <input id={id} className={cx("cs-input", inner && "cs-input-bare")} inputMode="decimal" defaultValue={defaultValue} disabled={disabled} aria-busy={loading ? true : undefined} aria-describedby={hint ? `${id}-msg` : undefined} />
  )
  return (
    <Field id={id} label={label} hint={hint}>
      <OuterIcons prepend={prependIcon} append={appendIcon}>
        <div className="cs-number" data-disabled={disabled ? "true" : undefined}>
          {inner ? (
            <div className="cs-input-wrap">
              <InnerIcon name={prependInnerIcon} />
              {input}
              <InnerIcon name={appendInnerIcon} loading={loading} />
            </div>
          ) : input}
          {unit && <span className="cs-unit">{unit}</span>}
        </div>
      </OuterIcons>
    </Field>
  )
}
