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
  gear: ["M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z", { c: [12, 12, 3] }],
  more: [{ c: [12, 5, 1] }, { c: [12, 12, 1] }, { c: [12, 19, 1] }],
  minus: ["M5 12h14"],
  fit: ["M8 3H5a2 2 0 0 0-2 2v3", "M21 8V5a2 2 0 0 0-2-2h-3", "M3 16v3a2 2 0 0 0 2 2h3", "M16 21h3a2 2 0 0 0 2-2v-3"],
  compare: [{ r: [3, 3, 18, 18, 2] }, "M12 3v18"],
  panel: [{ r: [3, 3, 18, 18, 2] }, "M15 3v18"],
  prev: ["m15 18-6-6 6-6"],
  next: ["m9 18 6-6-6-6"],
  help: [{ c: [12, 12, 10] }, "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3", "M12 17h.01"],
  chevron: ["m6 9 6 6 6-6"],
  image: [{ r: [3, 3, 18, 18, 2] }, { c: [9, 9, 2] }, "m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"],
  play: ["M6 3 20 12 6 21z"],
  pause: [{ r: [14, 4, 4, 16, 1] }, { r: [6, 4, 4, 16, 1] }],
  maximize: ["M15 3h6v6", "M9 21H3v-6", "m21 3-7 7", "m3 21 7-7"],
  music: ["M9 18V5l12-2v13", { c: [6, 18, 3] }, { c: [18, 16, 3] }],
  type: ["M4 7V4h16v3", "M9 20h6", "M12 4v16"],
  scissors: [{ c: [6, 6, 3] }, "M8.12 8.12 12 12", "M20 4 8.12 15.88", { c: [6, 18, 3] }, "M14.8 14.8 20 20"],
  volume: ["M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z", "M16 9a5 5 0 0 1 0 6"],
  eye: ["M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0", { c: [12, 12, 3] }],
  lock: [{ r: [3, 11, 18, 11, 2] }, "M7 11V7a5 5 0 0 1 10 0v4"],
  mic: ["M12 19v3", "M19 10v2a7 7 0 0 1-14 0v-2", { r: [9, 2, 6, 13, 3] }],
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
