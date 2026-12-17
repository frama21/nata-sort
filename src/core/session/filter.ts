// The view filter of design-system/components/FilterBar ("Isi dan perilaku (NATA grid dan filmstrip)"): it only
// narrows what is shown. The filter is kept per project on this device (the key-value port), never in the catalog.
import type { Flag, PresetLabel, Rating } from "../project/catalog/catalog"
import { isHexColor } from "../project/color"
import { NO_MARKS, type Marks } from "../project/catalog/marks"
import { coreConfig } from "../ports/config"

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

export const NO_FILTER: CatalogFilter = { rating: 0, labels: [], flag: "all", unsorted: false, folders: [] }

/** What a label chip of the filter may hold: a preset, or `custom` for every hex label. */
export type FilterLabel = PresetLabel | "custom"

/** The five preset labels. */
export const LABELS: readonly PresetLabel[] = ["red", "yellow", "green", "blue", "purple"]
/** The label chips of the filter: the presets, then `custom`. */
export const FILTER_LABELS: readonly FilterLabel[] = [...LABELS, "custom"]
const FLAGS: readonly string[] = ["all", "pick", "reject", "none"]

/**
 * Whether any chip is on.
 * @param f The filter.
 * @returns True when the view is narrowed.
 */
export const isFiltering = (f: CatalogFilter): boolean =>
  f.rating > 0 || f.labels.length > 0 || f.flag !== "all" || f.unsorted || f.folders.length > 0

/**
 * How many of the five filters (rating, flag, labels, Unsorted, folders) are on.
 * @param f The filter.
 * @returns The number of filters that narrow the view.
 */
export const activeFilterCount = (f: CatalogFilter): number =>
  [f.rating > 0, f.flag !== "all", f.labels.length > 0, f.unsorted, f.folders.length > 0].filter(Boolean).length

const matchesFlag = (want: CatalogFilter["flag"], flag: Flag): boolean =>
  want === "all" || (want === "none" ? flag === null : flag === want)

/**
 * Whether a photo passes the filter.
 * @param f The filter.
 * @param marks Its rating, label and flag.
 * @param folderId The id of the folder it was sorted into, if any.
 * @returns True when it stays in view.
 */
export const matchesFilter = (f: CatalogFilter, marks: Marks, folderId: string | undefined): boolean =>
  marks.rating >= f.rating &&
  (f.labels.length === 0 ||
    (marks.colorLabel !== null &&
      f.labels.includes(isHexColor(marks.colorLabel) ? "custom" : marks.colorLabel))) &&
  matchesFlag(f.flag, marks.flag) &&
  (!f.unsorted || folderId === undefined) &&
  (f.folders.length === 0 || (folderId !== undefined && f.folders.includes(folderId)))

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
  sorted: Readonly<Record<string, string | undefined>>,
  pinned: ReadonlySet<string> = new Set()
): number[] => {
  const all = !isFiltering(f)
  const out: number[] = []
  photos.forEach((p, i) => {
    if (all || pinned.has(p.key) || matchesFilter(f, marks.get(p.key) ?? NO_MARKS, sorted[p.key])) out.push(i)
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
      labels: Array.isArray(r.labels) ? FILTER_LABELS.filter(l => (r.labels as unknown[]).includes(l)) : [],
      flag: FLAGS.includes(r.flag as string) ? (r.flag as CatalogFilter["flag"]) : "all",
      unsorted: r.unsorted === true,
      folders: Array.isArray(r.folders)
        ? (r.folders as unknown[])
            .filter((id): id is string => typeof id === "string" && id.length <= 100)
            .slice(0, 100)
        : []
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
