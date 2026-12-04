import type { ReactNode } from "react"
import { Icon, TONE_ICON, type Tone } from "../../lib/icons.tsx"
import { Button } from "../Button/Button.tsx"

export type ToastTone = Tone | "progress"

export interface ToastProps {
  /** Ikon dan warnanya; `progress` memakai spinner untuk proses yang masih berjalan. */
  tone?: ToastTone
  /** `false` memicu transisi keluar ke bawah sebelum toast dilepas dari daftar. */
  open?: boolean
  /** Teks tombol aksi, mis. "Urungkan" atau "Coba lagi". */
  action?: string
  /** Dipanggil saat tombol aksi ditekan. */
  onAction?: () => void
  /** Kalimat kabar, kata kerja sama dengan tombolnya. */
  children?: ReactNode
}

/** Kabar singkat setelah aksi; masuk dan keluar lewat bawah dengan transition. */
export function Toast({ tone = "info", open, action, onAction, children }: ToastProps) {
  return (
    <div role="status" className="cs-layer cs-toast" data-open={open === false ? "false" : "true"}>
      <span className={`cs-tone-${tone}`}>{tone === "progress" ? <span className="cs-spinner" /> : <Icon name={TONE_ICON[tone]} />}</span>
      <span className="cs-toast-text">{children}</span>
      {action && <Button variant="text" size="small" onClick={onAction}>{action}</Button>}
    </div>
  )
}
