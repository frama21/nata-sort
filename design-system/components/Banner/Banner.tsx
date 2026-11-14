import type { ReactNode } from "react"
import { Icon, TONE_ICON, type Tone } from "../../lib/icons.tsx"
import { cx } from "../../lib/utils.ts"

export interface BannerProps {
  /** Nada pesan. `warning` dan `danger` juga diberi garis tepi berwarna; `danger` memakai `role="alert"`. */
  tone?: Tone
  /** Apa yang terjadi. */
  title: string
  /** Dampaknya dan langkah berikutnya. */
  children?: ReactNode
  /** Tombol aksi di kanan (biasanya Button `size="small"`). */
  action?: ReactNode
}

/** Pesan yang menetap di atas area kerja sampai masalahnya selesai. */
export function Banner({ tone = "info", title, children, action }: BannerProps) {
  return (
    <div className={cx("cs-banner", `cs-banner-${tone}`)} role={tone === "danger" ? "alert" : "status"}>
      <span className={`cs-tone-${tone}`}><Icon name={TONE_ICON[tone]} /></span>
      <div className="cs-banner-body">
        <span className="cs-banner-title">{title}</span>
        {children && <span className="cs-hint">{children}</span>}
      </div>
      {action}
    </div>
  )
}
