export interface SpinnerProps {
  /** Teks proses di kanan spinner, mis. "Membaca folder". */
  label?: string
}

/** Penanda proses yang durasinya tidak diketahui. */
export function Spinner({ label }: SpinnerProps) {
  return (
    <span className="cs-row" role="status">
      <span className="cs-spinner" aria-hidden="true" />
      {label && <span className="cs-hint">{label}</span>}
    </span>
  )
}
