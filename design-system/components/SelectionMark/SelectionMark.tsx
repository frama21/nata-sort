import type { App } from "../../lib/apps.ts"
import { cx } from "../../lib/utils.ts"

export interface SelectionMarkProps {
  /** Bentuk dan warna potongan: titik (RONA), kotak (NATA), batang (KALA). */
  app: App
  /** Sebaris dengan teks (label app, legenda), bukan menempel di sudut kanan atas item. */
  inline?: boolean
}

/** Penanda pilihan khas suite: potongan logo app di sudut kanan atas item terpilih. */
export function SelectionMark({ app, inline }: SelectionMarkProps) {
  return <span className={cx("cs-piece", `cs-piece-${app}`, inline && "cs-piece-inline")} aria-hidden="true" />
}
