import type { ReactNode } from "react"
import { cssVars, cx } from "../../lib/utils.ts"

export type BadgeTone = "neutral" | "accent"
export type BadgeDot = "success" | "warning" | "danger"

export interface BadgeProps {
  /** Kata status. Status selalu memakai kata, titik hanya pendukung. */
  children: ReactNode
  /** `neutral` latar surface-3, `accent` latar lembut warna app. */
  tone?: BadgeTone
  /** Titik warna status di kiri teks. */
  dot?: BadgeDot
  /** NATA: folder tujuan sortir, nomor warna 1 sampai 8. Latar penuh `folder-N`, teks `on-folder`, tanpa titik. */
  folder?: number
}

/** Label status kecil. */
export function Badge({ children, tone = "neutral", dot, folder }: BadgeProps) {
  return (
    <span
      className={cx("cs-badge", tone === "accent" && "cs-badge-accent", dot && "cs-badge-dot", folder !== undefined && "cs-badge-folder")}
      style={folder ? cssVars({ "--folder": `var(--folder-${folder})` }) : dot ? cssVars({ "--dot": `var(--${dot})` }) : undefined}
    >
      {children}
    </span>
  )
}
