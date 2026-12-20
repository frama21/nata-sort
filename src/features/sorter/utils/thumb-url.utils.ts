import { useCallback, useSyncExternalStore } from "react"

import type { PhotoFile } from "@/core/project"

// Small thumbnails for the grid and the filmstrip. Showing a 144 px cell from the full photo decodes up to 24 MP
// per cell; a 480 px JPEG made once costs tens of KB. Jobs run 2 at a time, newest request first, and a job that
// has not started is dropped when nobody wants it any more (a grid scrolled fast makes nothing nobody saw).
const MAX_THUMBS = 800
const MAX_JOBS = 2
const WIDTH = 480
const QUALITY = 0.7

const cache = new Map<File, string>() // insertion order is recency
const failed = new Set<File>()
const queue: PhotoFile[] = [] // the newest request is last, and runs first
const pinned = new Set<File>() // queued by `thumbUrl` (no subscriber to cancel them)
const active = new Set<File>() // queued or running
const listeners = new Map<File, Set<() => void>>()
let running = 0
let epoch = 0 // bumped by `revokeAllThumbUrls`: a job of an older epoch drops its result

// Where no small thumbnail can be made (vector files, no createImageBitmap, a failure) the cell shows the photo itself.
// Those URLs are the cells' own, apart from the viewer's (`photoUrl`), which lets go of what is outside its window.
const FALLBACK_MAX = 400
const fallback = new Map<File, string>()
const fallbackUrl = (photo: PhotoFile): string | null => {
  if (!photo.format.previewable) return null
  let url = fallback.get(photo.file)
  if (url) fallback.delete(photo.file)
  else url = URL.createObjectURL(photo.file)
  fallback.set(photo.file, url)
  for (const [file, old] of fallback) {
    if (fallback.size <= FALLBACK_MAX) break
    URL.revokeObjectURL(old)
    fallback.delete(file)
  }
  return url
}

const canMake = (photo: PhotoFile) =>
  photo.format.category === "standard" && typeof createImageBitmap === "function"

const notify = (file: File) => listeners.get(file)?.forEach(fn => fn())

const toJpeg = async (bitmap: ImageBitmap): Promise<Blob> => {
  const type = "image/jpeg"
  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0)
    return canvas.convertToBlob({ type, quality: QUALITY })
  }
  const canvas = document.createElement("canvas")
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0)
  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("toBlob gave no image"))), type, QUALITY)
  )
}

const make = async (file: File): Promise<string> => {
  const bitmap = await createImageBitmap(file, { resizeWidth: WIDTH, resizeQuality: "medium" })
  try {
    return URL.createObjectURL(await toJpeg(bitmap))
  } finally {
    bitmap.close()
  }
}

const store = (file: File, url: string) => {
  cache.set(file, url)
  for (const [old, oldUrl] of cache) {
    if (cache.size <= MAX_THUMBS) break
    URL.revokeObjectURL(oldUrl)
    cache.delete(old)
  }
}

const pump = () => {
  while (running < MAX_JOBS && queue.length) {
    const { file } = queue.pop()!
    pinned.delete(file)
    const started = epoch
    running++
    make(file)
      .then(url => {
        if (started !== epoch) URL.revokeObjectURL(url)
        else store(file, url)
      })
      .catch(() => {
        if (started === epoch) failed.add(file) // remembered: no retry loop
      })
      .finally(() => {
        running--
        if (started === epoch) {
          active.delete(file)
          notify(file)
        }
        pump()
      })
  }
}

const enqueue = (photo: PhotoFile, pin: boolean) => {
  const { file } = photo
  if (!canMake(photo) || cache.has(file) || failed.has(file)) return
  if (pin) pinned.add(file)
  if (active.has(file)) return
  active.add(file)
  queue.push(photo)
  pump()
}

const dequeue = (file: File) => {
  const i = queue.findIndex(p => p.file === file)
  if (i < 0 || pinned.has(file)) return // already running, or someone else asked for it
  queue.splice(i, 1)
  active.delete(file)
}

// The cached URL, refreshed as most recent; "" once making failed; null while pending or never asked.
const peek = (file: File): string | null => {
  const url = cache.get(file)
  if (url === undefined) return failed.has(file) ? "" : null
  cache.delete(file)
  cache.set(file, url)
  return url
}

/**
 * The small thumbnail URL of a photo if it is already made, else null. It never makes one: the viewer uses it as a
 * stand-in and must not start decodes of its own.
 * @param photo The photo.
 * @returns The object URL, or null.
 */
export const thumbUrl = (photo: PhotoFile): string | null => peek(photo.file) || null

/**
 * Like `thumbUrl`, but a thumbnail that is not made yet is queued (it will not be cancelled by a cell unmounting).
 * @param photo The photo.
 * @returns The object URL, or null while it is being made.
 */
export const requestThumbUrl = (photo: PhotoFile): string | null => {
  const url = peek(photo.file)
  if (url === null) enqueue(photo, true)
  return url || null
}

/**
 * A component's thumbnail URL: null while it is being made, and the full-photo URL (as before thumbnails existed)
 * for a format or browser that cannot make one, or when making failed. Mounting queues the making; unmounting
 * before it started cancels it. Disabled, it does nothing and returns null.
 * @param photo The photo.
 * @param enabled Whether this cell wants a small thumbnail (the grid does; the filmstrip shares the viewer's decode).
 * @returns The object URL, or null.
 */
export const useThumbUrl = (photo: PhotoFile, enabled = true): string | null => {
  const { file } = photo
  const subscribe = useCallback(
    (fn: () => void) => {
      if (!enabled) return () => {}
      let set = listeners.get(file)
      if (!set) listeners.set(file, (set = new Set()))
      set.add(fn)
      enqueue(photo, false)
      return () => {
        set.delete(fn)
        if (!set.size) {
          listeners.delete(file)
          dequeue(file)
        }
      }
    },
    [file, photo, enabled]
  )
  const ready = useSyncExternalStore(subscribe, () => (enabled ? peek(file) : null))
  if (!enabled) return null
  if (ready) return ready
  if (ready === "" || !canMake(photo))
    return photo.format.category === "video" || photo.format.category === "raw" ? null : fallbackUrl(photo)
  return null
}

/** Revokes every thumbnail URL and forgets the queue (a project closed or reloaded). */
export const revokeAllThumbUrls = (): void => {
  epoch++
  for (const url of cache.values()) URL.revokeObjectURL(url)
  cache.clear()
  for (const url of fallback.values()) URL.revokeObjectURL(url)
  fallback.clear()
  failed.clear()
  queue.length = 0
  pinned.clear()
  active.clear()
}
