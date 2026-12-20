import type { PresetLabel } from "../../project/index.ts"
import type { CatalogFilter, FilterLabel } from "../types/index.ts"

export const NO_FILTER: CatalogFilter = { rating: 0, labels: [], flag: "all", unsorted: false, folders: [] }

/** The five preset labels. */
export const LABELS: readonly PresetLabel[] = ["red", "yellow", "green", "blue", "purple"]
/** The label chips of the filter: the presets, then `custom`. */
export const FILTER_LABELS: readonly FilterLabel[] = [...LABELS, "custom"]
export const FILTER_FLAGS: readonly string[] = ["all", "pick", "reject", "none"]
