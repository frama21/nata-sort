import type { LabelColor } from "@/core/project"

/** Shift + 6..9 set red, yellow, green and blue (Katalog shortcuts; purple has no key). */
export const LABEL_KEYS: Partial<Record<LabelColor, string>> = {
  red: "Shift 6",
  yellow: "Shift 7",
  green: "Shift 8",
  blue: "Shift 9"
}
