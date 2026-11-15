import { cx } from "./utils.ts"

type IconPart = string | { c: readonly [number, number, number] } | { r: readonly [number, number, number, number, number] }

/** Ikon lucide yang dipakai panduan. Stroke 1.75; 16px di dalam kontrol, 20px di toolbar, 40px di empty state. */
export const ICONS = {
  folder: ["m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"],
  check: ["M20 6 9 17l-5-5"],
  x: ["M18 6 6 18", "m6 6 12 12"],
  undo: ["M9 14 4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"],
  flag: ["M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z", "M4 22v-7"],
  search: [{ c: [11, 11, 8] }, "m21 21-4.3-4.3"],
  settings: ["M20 7h-9", "M14 17H5", { c: [17, 17, 3] }, { c: [7, 7, 3] }],
  help: [{ c: [12, 12, 10] }, "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3", "M12 17h.01"],
  chevron: ["m6 9 6 6 6-6"],
  image: [{ r: [3, 3, 18, 18, 2] }, { c: [9, 9, 2] }, "m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"],
  film: [{ r: [3, 3, 18, 18, 2] }, "M7 3v18", "M3 7.5h4", "M3 12h18", "M3 16.5h4", "M17 3v18", "M17 7.5h4", "M17 16.5h4"],
  info: [{ c: [12, 12, 10] }, "M12 16v-4", "M12 8h.01"],
  alert: ["m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3", "M12 9v4", "M12 17h.01"],
  trash: ["M3 6h18", "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6", "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"],
  plus: ["M5 12h14", "M12 5v14"],
  download: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m7 10 5 5 5-5", "M12 15V3"],
  sun: [{ c: [12, 12, 4] }, "M12 2v2", "M12 20v2", "m4.93 4.93 1.41 1.41", "m17.66 17.66 1.41 1.41", "M2 12h2", "M20 12h2", "m6.34 17.66-1.41 1.41", "m19.07 4.93-1.41 1.41"],
  moon: ["M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"],
  done: [{ c: [12, 12, 10] }, "m9 12 2 2 4-4"]
} as const satisfies Record<string, readonly IconPart[]>

export type IconName = keyof typeof ICONS
export const ICON_NAMES = Object.keys(ICONS) as IconName[]

/** Path bintang untuk rating katalog. */
export const STAR = "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"

export type Tone = "info" | "success" | "warning" | "danger"
export const TONE_ICON: Record<Tone, IconName> = { success: "done", warning: "alert", danger: "alert", info: "info" }

export interface IconProps {
  name: IconName
  /** `md` 16px (default), `lg` 20px, `xl` 40px. */
  size?: "md" | "lg" | "xl"
  className?: string
}

export function Icon({ name, size = "md", className }: IconProps) {
  const parts: readonly IconPart[] = ICONS[name]
  return (
    <svg className={cx("cs-icon", size === "lg" && "cs-icon-lg", size === "xl" && "cs-icon-xl", className)} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {parts.map((d, i) =>
        typeof d === "string" ? <path key={i} d={d} />
        : "c" in d ? <circle key={i} cx={d.c[0]} cy={d.c[1]} r={d.c[2]} />
        : <rect key={i} x={d.r[0]} y={d.r[1]} width={d.r[2]} height={d.r[3]} rx={d.r[4]} />
      )}
    </svg>
  )
}
