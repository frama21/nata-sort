import type { ReactNode } from "react"
import { Icon, type IconName } from "../../lib/icons.tsx"

export interface EmptyStateProps {
  /** Ikon 40px di atas judul. */
  icon?: IconName
  /** Menyebut keadaannya ("Belum ada folder tujuan"). */
  title: string
  /** Satu kalimat langkah berikutnya. */
  children?: ReactNode
  /** Satu tombol untuk mulai. */
  action?: ReactNode
  /** `alert` bila layar gagal dimuat atau dirender (pembaca layar langsung membacakannya). */
  role?: "alert"
}

/** Layar kosong yang mengajak bertindak: ikon, judul, satu kalimat, satu tombol. */
export function EmptyState({ icon = "folder", title, children, action, role }: EmptyStateProps) {
  return (
    <div className="cs-empty" role={role}>
      <Icon name={icon} size="xl" />
      <h3 className="cs-empty-title">{title}</h3>
      {children && <p className="cs-empty-body">{children}</p>}
      {action}
    </div>
  )
}
