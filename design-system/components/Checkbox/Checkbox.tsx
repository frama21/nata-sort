import { cx } from "../../lib/utils.ts"

export type CheckboxTone = "neutral" | "accent" | "danger"

export interface CheckboxProps {
  /** Teks pilihan. Seluruh label bisa diklik. */
  label: string
  /** Satu kalimat penjelas di bawah label (fg-muted, 13px). */
  description?: string
  /** `neutral` untuk pengaturan biasa, `accent` untuk pilihan utama di layar, `danger` hanya untuk pilihan yang menghapus. */
  tone?: CheckboxTone
  /** Tercentang saat pertama tampil. */
  defaultChecked?: boolean
  /** Nonaktif, kotak dan label meredup. */
  disabled?: boolean
}

/** Pilihan ya atau tidak yang berlaku setelah disimpan atau dijalankan. */
export function Checkbox({ label, description, tone = "neutral", defaultChecked, disabled }: CheckboxProps) {
  return (
    <label className="cs-choice">
      <input type="checkbox" className={cx("cs-check", tone !== "neutral" && `cs-check-${tone}`)} defaultChecked={defaultChecked} disabled={disabled} />
      <span className="cs-choice-text">
        <span>{label}</span>
        {description && <span className="cs-choice-desc">{description}</span>}
      </span>
    </label>
  )
}
