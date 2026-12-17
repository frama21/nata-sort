// The view filter of design-system/components/FilterBar ("Isi dan perilaku (NATA grid dan filmstrip)"): it only
// narrows what is shown. The filter is kept per project on this device (the key-value port), never in the catalog.
import type { Flag, LabelColor, Rating } from "../project/catalog/catalog"
import { NO_MARKS, type Marks } from "../project/catalog/marks"
import { coreConfig } from "../ports/config"

export interface CatalogFilter {
  /** At least this many stars; 0 is any. */
  rating: Rating
  /** Any of these labels; empty is any. */
  labels: LabelColor[]
  flag: "all" | "pick" | "reject" | "none"
  /** Only photos not sorted into a folder yet (NATA only). */
  unsorted: boolean
}

export const NO_FILTER: CatalogFilter = { rating: 0, labels: [], flag: "all", unsorted: false }

export const LABELS: readonly LabelColor[] = ["red", "yellow", "green", "blue", "purple"]
const FLAGS: readonly string[] = ["all", "pick", "reject", "none"]

/**
 * Whether any chip is on.
 * @param f The filter.
 * @returns True when the view is narrowed.
 */
export const isFiltering = (f: CatalogFilter): boolean =>
  f.rating > 0 || f.labels.length > 0 || f.flag !== "all" || f.unsorted

const matchesFlag = (want: CatalogFilter["flag"], flag: Flag): boolean =>
  want === "all" || (want === "none" ? flag === null : flag === want)

/**
 * Whether a photo passes the filter.
 * @param f The filter.
 * @param marks Its rating, label and flag.
 * @param sorted Whether it was sorted into a folder.
 * @returns True when it stays in view.
 */
export const matchesFilter = (f: CatalogFilter, marks: Marks, sorted: boolean): boolean =>
  marks.rating >= f.rating &&
  (f.labels.length === 0 || (marks.colorLabel !== null && f.labels.includes(marks.colorLabel))) &&
  matchesFlag(f.flag, marks.flag) &&
  (!f.unsorted || !sorted)

/**
 * The indices (into `photos`) in view. A photo in `pinned` stays although it no longer matches: it left the filter
 * because it was just marked, and stays until the user moves on.
 * @param photos All photos.
 * @param f The filter.
 * @param marks Marks by photo key.
 * @param sorted Photo key to folder id.
 * @param pinned Keys that stay in view.
 * @returns Ascending indices.
 */
export const visibleIndices = (
  photos: readonly { key: string }[],
  f: CatalogFilter,
  marks: ReadonlyMap<string, Marks>,
  sorted: Readonly<Record<string, unknown>>,
  pinned: ReadonlySet<string> = new Set()
): number[] => {
  const all = !isFiltering(f)
  const out: number[] = []
  photos.forEach((p, i) => {
    if (all || pinned.has(p.key) || matchesFilter(f, marks.get(p.key) ?? NO_MARKS, !!sorted[p.key])) out.push(i)
  })
  return out
}

/**
 * The visible index next to `from` in a direction (`from` need not be visible).
 * @param visible Ascending visible indices.
 * @param from The index to start from.
 * @param dir 1 for the next one, -1 for the previous one.
 * @returns The index, or null at the end.
 */
export const stepVisible = (visible: readonly number[], from: number, dir: 1 | -1): number | null =>
  (dir === 1 ? visible.find(i => i > from) : visible.findLast(i => i < from)) ?? null

const storageKey = (projectId: string) => `nata.filter.${projectId}`

/**
 * The filter saved for a project (invalid or missing data gives no filter).
 * @param projectId The project's id.
 * @returns The filter.
 */
export const loadFilter = (projectId: string): CatalogFilter => {
  try {
    const raw: unknown = JSON.parse(coreConfig().keyValue.getItem(storageKey(projectId)) ?? "null")
    if (typeof raw !== "object" || raw === null) return NO_FILTER
    const r = raw as Record<string, unknown>
    const rating =
      Number.isInteger(r.rating) && (r.rating as number) >= 0 && (r.rating as number) <= 5 ? r.rating : 0
    return {
      rating: rating as Rating,
      labels: Array.isArray(r.labels) ? LABELS.filter(l => (r.labels as unknown[]).includes(l)) : [],
      flag: FLAGS.includes(r.flag as string) ? (r.flag as CatalogFilter["flag"]) : "all",
      unsorted: r.unsorted === true
    }
  } catch {
    return NO_FILTER
  }
}

/**
 * Saves the filter of a project (removes it when no chip is on).
 * @param projectId The project's id.
 * @param f The filter.
 */
export const saveFilter = (projectId: string, f: CatalogFilter) => {
  try {
    if (isFiltering(f)) coreConfig().keyValue.setItem(storageKey(projectId), JSON.stringify(f))
    else coreConfig().keyValue.removeItem(storageKey(projectId))
  } catch {
    // Storage is blocked: the filter just lasts for this session.
  }
}
