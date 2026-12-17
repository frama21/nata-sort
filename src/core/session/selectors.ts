// What the UI derives from the state: pure functions of it. The two that cost something to compute are kept by the
// identity of their inputs, so the same photos, marks and filter give the same array again.
import type { Marks } from "../project/catalog/marks"
import type { PhotoFile } from "../project/project.types"
import { visibleIndices } from "./filter"
import type { SessionState } from "./session.types"

/**
 * Remembers the last result of a function by the identity of its arguments.
 * @param fn - A pure function.
 * @returns The same function, answering from memory while its arguments are the same objects.
 */
const memoLast = <A extends readonly unknown[], R>(fn: (...args: A) => R): ((...args: A) => R) => {
  let last: { args: A; result: R } | undefined
  return (...args) => {
    if (last && last.args.every((a, i) => Object.is(a, args[i]))) return last.result
    last = { args, result: fn(...args) }
    return last.result
  }
}

const marksOfPhotos = memoLast(
  (
    photos: PhotoFile[],
    marksByPath: SessionState["marksByPath"],
    movedPaths: SessionState["movedPaths"]
  ): ReadonlyMap<string, Marks> => {
    const byKey = new Map<string, Marks>()
    for (const p of photos) {
      const marks = marksByPath.get(movedPaths[p.key] ?? p.name)
      if (marks) byKey.set(p.key, marks)
    }
    return byKey
  }
)

/**
 * The marks by photo key, for the thumbnails and the info panel.
 * @param s - The state.
 * @returns Rating, label and flag by photo key; a photo without data has no entry.
 */
export const selectCatalogMarks = (s: SessionState): ReadonlyMap<string, Marks> =>
  marksOfPhotos(s.photos, s.marksByPath, s.movedPaths)

const visibleOfPhotos = memoLast(
  (
    photos: SessionState["photos"],
    filter: SessionState["filter"],
    marks: ReadonlyMap<string, Marks>,
    sortedPhotos: SessionState["sortedPhotos"],
    pinned: SessionState["pinned"]
  ) => visibleIndices(photos, filter, marks, sortedPhotos, pinned)
)

/**
 * What is in view: the whole folder, or what passes the filter (plus photos that just left it by being marked).
 * @param s - The state.
 * @returns Ascending indices into `photos`.
 */
export const selectVisible = (s: SessionState): number[] =>
  visibleOfPhotos(s.photos, s.filter, selectCatalogMarks(s), s.sortedPhotos, s.pinned)

/**
 * Whether there is something to undo.
 * @param s - The state.
 * @returns True when the undo stack is not empty.
 */
export const selectCanUndo = (s: SessionState): boolean => s.undoStack.length > 0

/**
 * The photo in view.
 * @param s - The state.
 * @returns The photo, or null when there is none.
 */
export const selectCurrentPhoto = (s: SessionState): PhotoFile | null => s.photos[s.currentIndex] ?? null

/**
 * Name and colour of a folder.
 * @param s - The state.
 * @param folderId - The folder's id.
 * @returns Its display data, or null when the id is empty or unknown.
 */
export const selectFolderMeta = (
  s: SessionState,
  folderId: string | undefined
): { name: string; color: string } | null => {
  if (!folderId) return null
  const f = s.folders.find(x => x.id === folderId)
  return f ? { name: f.name, color: f.color } : null
}

/**
 * The folder the photo in view was sorted into.
 * @param s - The state.
 * @returns Its display data, or null.
 */
export const selectCurrentFolder = (s: SessionState): { name: string; color: string } | null => {
  const photo = s.photos[s.currentIndex]
  if (!photo) return null
  return selectFolderMeta(s, s.sortedPhotos[photo.key])
}

/**
 * How many operations of this session succeeded and failed.
 * @param s - The state.
 * @returns The counts.
 */
export const selectOperationStats = (s: SessionState): { success: number; failed: number; total: number } => {
  const success = s.operations.filter(o => o.success).length
  return { success, failed: s.operations.length - success, total: s.operations.length }
}

/**
 * The indices (into `photos`) of the selected photos.
 * @param s - The state.
 * @returns Ascending indices.
 */
export const selectSelectedIndices = (s: SessionState): number[] =>
  s.photos.map((p, i) => (s.selectedKeys.has(p.key) ? i : -1)).filter(i => i >= 0)
