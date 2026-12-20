// RAW THUMBNAILS: decode small embedded previews for ALL RAW photos in the background (concurrency-capped) so the
// filmstrip/grid show them. Worker-free and memory-light; each key is attempted at most once per session.
import { coreConfig } from "../../ports/index.ts"
import { RAW_THUMB_CONCURRENCY } from "../constants/index.ts"
import type { SessionContext } from "../types/index.ts"

/**
 * Makes the RAW thumbnail service of a session. It registers one watcher, made after the other RAW watchers.
 * @param ctx - What the services of the session share.
 */
export const createRawThumbnailsService = (ctx: SessionContext) => {
  const { set, watch, emit, rt } = ctx

  watch(
    s => [s.photos],
    ({ photos }) => {
      const pending = photos.filter(p => p.format.category === "raw" && !rt.rawThumbKeys.has(p.key))
      if (pending.length === 0) return

      let cancelled = false
      let cursor = 0
      const worker = async () => {
        while (!cancelled && cursor < pending.length) {
          const p = pending[cursor++]
          if (rt.rawThumbKeys.has(p.key) || rt.rawThumbQueue.has(p.key)) continue
          rt.rawThumbQueue.add(p.key)
          try {
            const url = await coreConfig().decoder?.rawThumbnail(p.file)
            if (cancelled) {
              if (url) emit({ type: "urlRevoked", url })
            } else {
              rt.rawThumbKeys.add(p.key) // done (even if no preview) — don't retry
              if (url) set(s => ({ rawThumbUrls: new Map(s.rawThumbUrls).set(p.key, url) }))
            }
          } catch {
            rt.rawThumbKeys.add(p.key)
          } finally {
            rt.rawThumbQueue.delete(p.key)
          }
        }
      }
      void Promise.all(Array.from({ length: Math.min(RAW_THUMB_CONCURRENCY, pending.length) }, () => worker()))

      return () => {
        cancelled = true
      }
    }
  )
}
