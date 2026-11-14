import { useId } from "react"
import { Field } from "../../lib/Field.tsx"

export interface NumberFieldProps {
  /** Label di atas field. */
  label?: string
  /** Petunjuk singkat di bawah field. */
  hint?: string
  /** Nilai awal sebagai teks, desimal memakai koma (mis. "4,0"). */
  defaultValue?: string
  /** Satuan di sisi kanan: px, %, dtk, fps. */
  unit?: string
}

/** Isian angka dengan satuan, rata kanan, angka tabular. */
export function NumberField({ label, hint, defaultValue, unit }: NumberFieldProps) {
  const id = useId()
  return (
    <Field id={id} label={label} hint={hint}>
      <div className="cs-number">
        <input id={id} className="cs-input" inputMode="decimal" defaultValue={defaultValue} aria-describedby={hint ? `${id}-msg` : undefined} />
        {unit && <span className="cs-unit">{unit}</span>}
      </div>
    </Field>
  )
}
