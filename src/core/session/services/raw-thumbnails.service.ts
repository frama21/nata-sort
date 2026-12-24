// THUMBNAILS: make small previews for ALL the files that need the platform for one (RAW, HEIC, TIFF, JPEG 2000, a
// video's frame) in the background (concurrency-capped) so the filmstrip/grid show them. Worker-free and memory-light. One pump picks the next photo only when a slot is free, so
// what is on screen right now goes first; a decode outlives a new photo list and is dropped only if its photo is gone.
import { coreConfig } from "../../ports/index.ts"
import type { PhotoFile } from "../../project/index.ts"
import { RAW_THUMB_CONCURRENCY } from "../constants/index.ts"
import { nextRawThumb } from "../helpers/index.ts"
import type { SessionContext } from "../types/index.ts"

/**
 * Makes the RAW thumbnail service of a session. It registers one watcher, made after the other RAW watchers.
 * @param ctx - What the services of the session share.
 * @returns Telling which photos are on screen.
 */
export const createRawThumbnailsService = (ctx: SessionContext) => {
  const { get, set, watch, emit, rt } = ctx
  let running = 0
  // The epoch the watched photo list belongs to. After a clear, the old project's list is still in the state until
  // the new one arrives, and nothing may be picked from it.
  let listEpoch = rt.rawThumbEpoch

  const decode = async (photo: PhotoFile) => {
    const epoch = rt.rawThumbEpoch
    let url: string | null | undefined
    try {
      url = await coreConfig().decoder?.rawThumbnail(photo.file)
    } catch {
      url = null // done all the same: a file that fails once is not tried again
    }
    // A clear emptied the queue: the key there now, if any, belongs to a newer decode and stays.
    const cleared = epoch !== rt.rawThumbEpoch
    if (!cleared) rt.rawThumbQueue.delete(photo.key)
    if (cleared || !get().photos.some(p => p.key === photo.key && p.file === photo.file)) {
      if (url) emit({ type: "urlRevoked", url })
      return
    }
    rt.rawThumbKeys.add(photo.key)
    if (url) set(s => ({ rawThumbUrls: new Map(s.rawThumbUrls).set(photo.key, url) }))
  }

  const pump = () => {
    while (running < RAW_THUMB_CONCURRENCY && listEpoch === rt.rawThumbEpoch) {
      const { photos, currentIndex } = get()
      const photo = nextRawThumb(photos, currentIndex, rt.rawThumbsInView, p => {
        return rt.rawThumbKeys.has(p.key) || rt.rawThumbQueue.has(p.key)
      })
      if (!photo) return
      rt.rawThumbQueue.add(photo.key)
      running++
      void decode(photo).finally(() => {
        running--
        pump()
      })
    }
  }

  watch(
    s => [s.photos],
    () => {
      listEpoch = rt.rawThumbEpoch
      pump()
    }
  )

  // Kept in the runtime, not in the state: scrolling must not render the page again.
  const setPhotosInView = (keys: readonly string[]) => {
    rt.rawThumbsInView = new Set(keys)
  }

  return { setPhotosInView }
}
