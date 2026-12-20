import type { PhotoFile } from "@/core/project"

// Object URLs for previews are made when a photo is first shown and kept in a bounded LRU: a folder of thousands
// of photos never holds thousands of URLs. The key is the File object, so a re-read folder never gets a stale URL.
const MAX_URLS = 400
const urls = new Map<File, string>() // insertion order is recency

/**
 * The preview URL of a photo, created on first use. Returns null for formats that have no direct preview.
 * @param photo The photo.
 * @returns The object URL, or null.
 */
export const photoUrl = (photo: PhotoFile): string | null => {
  if (!photo.format.previewable) return null
  let url = urls.get(photo.file)
  if (url) urls.delete(photo.file)
  else url = URL.createObjectURL(photo.file)
  urls.set(photo.file, url)
  for (const [file, old] of urls) {
    if (urls.size <= MAX_URLS) break
    URL.revokeObjectURL(old)
    urls.delete(file)
  }
  return url
}

/**
 * Forgets a photo's URL so the next `photoUrl` makes a fresh one (forces the browser to decode again).
 * @param photo The photo.
 */
export const dropPhotoUrl = (photo: PhotoFile): void => {
  const url = urls.get(photo.file)
  if (url) URL.revokeObjectURL(url)
  urls.delete(photo.file)
}

/** Revokes every URL (a project closed or reloaded). */
export const revokeAllPhotoUrls = (): void => {
  for (const url of urls.values()) URL.revokeObjectURL(url)
  urls.clear()
}

/**
 * Revokes (and forgets) every URL whose file is not in `keep`: the viewer keeps only the photos around the one in
 * view, so a long run of steps does not pile up decoded previews. A kept file keeps its URL.
 * @param keep The files to keep.
 */
export const retainPhotoUrls = (keep: ReadonlySet<File>): void => {
  for (const [file, url] of urls) {
    if (keep.has(file)) continue
    URL.revokeObjectURL(url)
    urls.delete(file)
  }
}
