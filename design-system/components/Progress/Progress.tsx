export interface ProgressProps {
  /** Nama proses, juga `aria-label` bilah. */
  label: string
  /** Persen selesai, 0 sampai 100. */
  value: number
}

/** Bilah progres dengan label dan persen tabular; isian memakai `--accent` app. */
export function Progress({ label, value }: ProgressProps) {
  return (
    <div className="cs-progress">
      <div className="cs-progress-head">
        <span>{label}</span>
        <span className="cs-num cs-hint">{value}%</span>
      </div>
      <div className="cs-progress-track" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className="cs-progress-fill" style={{ transform: `scaleX(${value / 100})` }} />
      </div>
    </div>
  )
}
