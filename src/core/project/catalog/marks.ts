// Rating, color label and flag of a file in the shared catalog (design-system/components/CatalogMarks): what a
// file's marks are and the toggle rules. Writing them is in the catalog service; the keys that ask for them
// belong to the UI.
import type { Catalog, Flag, LabelColor, Rating } from "./catalog"

/** What the catalog says about one file; the default is "no data" and shows no marks. */
export interface Marks {
  rating: Rating
  colorLabel: LabelColor | null
  flag: Flag
}

export const NO_MARKS: Marks = { rating: 0, colorLabel: null, flag: null }

/** What a shortcut asks for; pressing the same value again clears it (rating 0 always clears). */
export type CatalogAction =
  | { kind: "rating"; value: Rating }
  | { kind: "label"; value: LabelColor }
  | { kind: "flag"; value: "pick" | "reject" }

/**
 * The marks after an action: the same rating, label or flag again clears it.
 * @param cur The marks now.
 * @param a The action.
 * @returns The new marks.
 */
export const applyAction = (cur: Marks, a: CatalogAction): Marks => {
  if (a.kind === "rating") return { ...cur, rating: a.value === cur.rating ? 0 : a.value }
  if (a.kind === "label") return { ...cur, colorLabel: a.value === cur.colorLabel ? null : a.value }
  return { ...cur, flag: a.value === cur.flag ? null : a.value }
}

/**
 * The marks of every file of a catalog, by path relative to the project folder; files without data are left out.
 * @param catalog The catalog.
 * @returns The marks by path.
 */
export const marksOf = (catalog: Catalog): Map<string, Marks> => {
  const map = new Map<string, Marks>()
  // A catalog of a newer schema is read-only but may lack `files` (it is not checked beyond the schema number).
  for (const f of Object.values(catalog.files ?? {})) {
    if (f.rating || f.colorLabel || f.flag)
      map.set(f.path, { rating: f.rating, colorLabel: f.colorLabel, flag: f.flag })
  }
  return map
}
