// The VIEW FILTER and the MARKS of photos in the shared catalog (rating, colour label, flag).
import { type PhotoFile } from "../../project/index.ts"
import {
  NO_MARKS,
  applyAction,
  loadMarks,
  writeMarks,
  type CatalogAction,
  type CatalogWrite,
  type Marks
} from "../../catalog/index.ts"
import { NO_PINNED } from "../constants/index.ts"
import { isFiltering, pathOf, selectCatalogMarks, stepVisible, visibleIndices } from "../helpers/index.ts"
import type { CatalogFilter, SessionContext } from "../types/index.ts"
import { saveFilter } from "./filter.service.ts"
import type { createNoticeService } from "./notice.service.ts"

// The mark an action changes, with its new value.
const patchOf = (action: CatalogAction, next: Marks): Partial<Marks> => {
  if (action.kind === "rating") return { rating: next.rating }
  if (action.kind === "label") return { colorLabel: next.colorLabel }
  return { flag: next.flag }
}

/**
 * Makes the marks service of a session.
 * @param ctx - What the services of the session share.
 * @param deps - The notice service.
 * @param deps.notice - Tells why the catalog was not changed.
 * @returns Setting the filter and marking photos.
 */
export const createMarksService = (
  ctx: SessionContext,
  deps: { notice: ReturnType<typeof createNoticeService>["notice"] }
) => {
  const { get, set, rt } = ctx
  const { notice } = deps

  const setFilter = (next: CatalogFilter) => {
    const s = get()
    const nextVisible = visibleIndices(s.photos, next, selectCatalogMarks(s), s.sortedPhotos)
    set({ filter: next, pinned: NO_PINNED })
    if (s.projectId) saveFilter(s.projectId, next)
    // The selection and the current photo follow what stays in view.
    set(cur => {
      const keep = new Set(nextVisible.map(i => s.photos[i].key))
      const kept = new Set([...cur.selectedKeys].filter(k => keep.has(k)))
      return kept.size === cur.selectedKeys.size ? {} : { selectedKeys: kept }
    })
    if (!nextVisible.includes(s.currentIndex)) {
      const to = stepVisible(nextVisible, s.currentIndex, 1) ?? stepVisible(nextVisible, s.currentIndex, -1)
      if (to !== null) set({ currentIndex: to })
    }
  }

  // Writes the same marks patch to the given photos: shown at once, then written to the catalog.
  const commitMarks = (targets: PhotoFile[], patch: Partial<Marks>): Promise<CatalogWrite | "failed"> => {
    const root = rt.rootHandle!
    const s = get()
    const files = targets.map(p => ({
      path: pathOf(s, p),
      file: p.file,
      marks: { ...(s.marksByPath.get(pathOf(s, p)) ?? NO_MARKS), ...patch }
    }))
    // Marked photos that leave the filter stay in view until the user moves on.
    if (isFiltering(s.filter)) set({ pinned: new Set(targets.map(p => p.key)) })
    set(cur => {
      const m = new Map(cur.marksByPath)
      // A file with no mark left has no entry, as in what `loadMarks` reads back from the catalog.
      for (const f of files) {
        if (f.marks.rating || f.marks.colorLabel || f.marks.flag) m.set(f.path, f.marks)
        else m.delete(f.path)
      }
      return { marksByPath: m }
    })
    return writeMarks(root, files).then(result => {
      notice(result)
      if (result === "readonly" || result === "corrupt") set({ catalogWritable: false })
      if (result !== "written") void loadMarks(root).then(m => rt.rootHandle === root && set({ marksByPath: m }))
      return result
    })
  }

  const applyCatalogAction = (action: CatalogAction) => {
    const s = get()
    const root = rt.rootHandle
    const current = s.photos[s.currentIndex]
    if (!root || !current || !s.catalogWritable) return
    const targets = s.selectedKeys.size > 0 ? s.photos.filter(p => s.selectedKeys.has(p.key)) : [current]
    // One decision for the whole selection, taken from the photo in view (else the first selected).
    const lead = targets.find(p => p.key === current.key) ?? targets[0]
    const next = applyAction(selectCatalogMarks(s).get(lead.key) ?? NO_MARKS, action)
    void commitMarks(targets, patchOf(action, next))
  }

  const setMarksOf = (keys: readonly string[], patch: Partial<Marks>) => {
    const s = get()
    const wanted = new Set(keys)
    const targets = s.photos.filter(p => wanted.has(p.key))
    if (!rt.rootHandle || targets.length === 0 || !s.catalogWritable) return Promise.resolve("skipped" as const)
    return commitMarks(targets, patch)
  }

  return { setFilter, applyCatalogAction, setMarksOf }
}
