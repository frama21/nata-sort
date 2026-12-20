import type { AccentOption } from "../types"

// Language names are shown in their own language so they stay recognizable after a wrong switch.
export const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "id", label: "Bahasa Indonesia" }
] as const

// The accent is one of the three suite logo colours; each swatch is that logo colour.
/** How far an arrow key moves the accent choice. */
export const ARROW_STEP = new Map([
  ["ArrowRight", 1],
  ["ArrowDown", 1],
  ["ArrowLeft", -1],
  ["ArrowUp", -1]
])

export const ACCENTS: AccentOption[] = [
  { value: "nata", swatch: "bg-(--nata-accent)", labelKey: "settings.accentNata" },
  { value: "rona", swatch: "bg-(--rona-accent)", labelKey: "settings.accentRona" },
  { value: "kala", swatch: "bg-(--kala-accent)", labelKey: "settings.accentKala" }
]
