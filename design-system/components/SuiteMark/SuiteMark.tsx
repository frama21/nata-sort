import type { App } from "../../lib/apps.ts"
import { APPS } from "../../lib/apps.ts"
import { LOGOS } from "../../lib/logos.ts"

export interface SuiteMarkProps {
  /** App yang logonya ditampilkan. */
  app?: App
  /** `mark` simbol saja (persegi), `logo` simbol dengan wordmark. */
  variant?: "mark" | "logo"
  /** Tinggi dalam px; lebar logo mengikuti rasio SVG asli. */
  size?: number
}

/** Logo app dari file SVG asli, warna bingkai dan potongan diikat ke token. */
export function SuiteMark({ app = "rona", variant = "mark", size = 24 }: SuiteMarkProps) {
  const logo = variant === "logo"
  const width = logo ? size * (app === "rona" ? 796 : 752) / 256 : size
  return (
    <span
      className="cs-mark"
      role="img"
      aria-label={APPS[app].name}
      style={{ width, height: size }}
      dangerouslySetInnerHTML={{ __html: logo ? LOGOS[app].logo : LOGOS[app].mark }}
    />
  )
}
