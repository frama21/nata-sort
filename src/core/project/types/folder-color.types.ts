import type { FOLDER_COLORS } from "../constants/index.ts"
import type { HexColor } from "./color.types.ts"

/**
 * What a folder's `color` holds: a preset, a custom canonical hex, or the legacy neutral `bg-folder-8` (still read
 * and shown, never offered).
 */
export type FolderColor = (typeof FOLDER_COLORS)[number] | "bg-folder-8" | HexColor
