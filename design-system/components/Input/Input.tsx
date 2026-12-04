import { useId, type InputHTMLAttributes } from "react"
import { Field, InnerIcon, OuterIcons } from "../../lib/Field.tsx"
import { type IconName } from "../../lib/icons.tsx"
import { cx } from "../../lib/utils.ts"

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Label di atas field, selalu terlihat. */
  label?: string
  /** Petunjuk singkat di bawah field. */
  hint?: string
  /** Pesan error: apa yang salah dan cara memperbaikinya. Menggantikan hint dan menandai `aria-invalid`. */
  error?: string
  /** Ikon di luar kotak, sebelum field. Hanya penanda jenis isian; bukan tombol. */
  prependIcon?: IconName
  /** Ikon di dalam kotak, di kiri teks (mis. kaca pembesar pada pencarian). */
  prependInnerIcon?: IconName
  /** Ikon di dalam kotak, di kanan teks. Digantikan spinner selama `loading`. */
  appendInnerIcon?: IconName
  /** Ikon di luar kotak, setelah field. Hanya penanda; bukan tombol. */
  appendIcon?: IconName
  /** Proses sedang berjalan (mis. mencari): spinner di sisi kanan dalam kotak dan `aria-busy`. Teks tetap bisa diketik. */
  loading?: boolean
}

/** Isian teks satu baris dengan label, hint, error, ikon di luar dan di dalam kotak, serta keadaan loading. */
export function Input({ label, hint, error, id, className, prependIcon, prependInnerIcon, appendInnerIcon, appendIcon, loading, disabled, ...rest }: InputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const input = (
    <input
      id={inputId}
      className={cx("cs-input", (prependInnerIcon || appendInnerIcon || loading) && "cs-input-bare", className)}
      disabled={disabled}
      aria-invalid={error ? true : undefined}
      aria-busy={loading ? true : undefined}
      aria-describedby={hint || error ? `${inputId}-msg` : undefined}
      {...rest}
    />
  )
  const inner = prependInnerIcon || appendInnerIcon || loading
  const box = inner ? (
    <div className="cs-input-wrap" data-invalid={error ? "true" : undefined} data-disabled={disabled ? "true" : undefined}>
      <InnerIcon name={prependInnerIcon} />
      {input}
      <InnerIcon name={appendInnerIcon} loading={loading} />
    </div>
  ) : input
  return (
    <Field id={inputId} label={label} hint={hint} error={error}>
      <OuterIcons prepend={prependIcon} append={appendIcon}>{box}</OuterIcons>
    </Field>
  )
}
