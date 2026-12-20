import type { Flag, LabelColor, Rating } from "./catalog.types.ts"

/** What the catalog says about one file; the default is "no data" and shows no marks. */
export interface Marks {
  rating: Rating
  colorLabel: LabelColor | null
  flag: Flag
}

/** What a shortcut asks for; pressing the same value again clears it (rating 0 always clears). */
export type CatalogAction =
  | { kind: "rating"; value: Rating }
  | { kind: "label"; value: LabelColor }
  | { kind: "flag"; value: "pick" | "reject" }
