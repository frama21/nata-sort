import type { PresetLabel, Rating } from "../../catalog/index.ts"

/** What a label chip of the filter may hold: a preset, or `custom` for every hex label. */
export type FilterLabel = PresetLabel | "custom"

export interface CatalogFilter {
  /** At least this many stars; 0 is any. */
  rating: Rating
  /** Any of these labels; empty is any. `custom` is any photo whose label is a hex colour. */
  labels: FilterLabel[]
  flag: "all" | "pick" | "reject" | "none"
  /** Only photos not sorted into a folder yet (NATA only). */
  unsorted: boolean
  /** Only photos sorted into one of these folders (their ids); empty is any (NATA only). */
  folders: string[]
}
