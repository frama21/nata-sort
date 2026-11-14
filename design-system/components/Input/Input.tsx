import { useId, type InputHTMLAttributes } from "react"
import { Field } from "../../lib/Field.tsx"
import { cx } from "../../lib/utils.ts"

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Label di atas field, selalu terlihat. */
  label?: string
  /** Petunjuk singkat di bawah field. */
  hint?: string
  /** Pesan error: apa yang salah dan cara memperbaikinya. Menggantikan hint dan menandai `aria-invalid`. */
  error?: string
}

/** Isian teks satu baris dengan label, hint, dan pesan error. */
export function Input({ label, hint, error, id, className, ...rest }: InputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <Field id={inputId} label={label} hint={hint} error={error}>
      <input
        id={inputId}
        className={cx("cs-input", className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${inputId}-msg` : undefined}
        {...rest}
      />
    </Field>
  )
}
