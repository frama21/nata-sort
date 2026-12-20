import { FOLDER_COLORS, LEGACY_FOLDER_COLORS } from "../constants/index.ts"
import type { FolderColor } from "../types/index.ts"
import { parseHex } from "./color.helpers.ts"

/**
 * A saved folder colour as one the app shows. Old projects hold Tailwind palette classes; a hex is made canonical
 * (upper case and three digits become six lower-case digits); anything unknown becomes the neutral stone colour. The saved file is not rewritten
 * until the next save.
 * @param color The `color` string stored with a folder.
 * @returns A preset, `bg-folder-8` or a canonical hex.
 */
export const normalizeFolderColor = (color: unknown): FolderColor => {
  if (typeof color !== "string") return "bg-folder-8"
  const known = [...FOLDER_COLORS, "bg-folder-8" as const].find(c => c === color)
  if (known) return known
  if (Object.hasOwn(LEGACY_FOLDER_COLORS, color)) return LEGACY_FOLDER_COLORS[color]
  return (color.trim().startsWith("#") ? parseHex(color) : null) ?? "bg-folder-8"
}
