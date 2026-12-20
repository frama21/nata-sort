// LAZY METADATA: extract for the current photo (+ neighbours) on demand, and write what was found, debounced.
import debounce from "lodash.debounce"

import { extractMetadata, type PhotoMetadata } from "../../media/index.ts"
import type { FolderPort } from "../../ports/index.ts"
import { METADATA_PERSIST_DEBOUNCE_MS } from "../../project/index.ts"
import { updateDatabaseMetadata } from "../../db/index.ts"
import { navWindow, selectVisible } from "../helpers/index.ts"
import type { SessionContext } from "../types/index.ts"

/**
 * Makes the metadata service of a session. It registers the watcher that reads metadata for the photos in the
 * preparation window, so it is made after the navigation service.
 * @param ctx - What the services of the session share.
 * @returns Writing the pending metadata now.
 */
export const createMetadataService = (ctx: SessionContext) => {
  const { get, set, watch, rt } = ctx

  // DEBOUNCED METADATA PERSIST
  const persistMetadata = debounce(
    (handle: FolderPort, cache: Record<string, PhotoMetadata>) => updateDatabaseMetadata(handle, cache),
    METADATA_PERSIST_DEBOUNCE_MS
  )

  watch(
    s => [s.currentIndex, s.photos, s.metadataByKey, s.navEpoch],
    s => {
      const { photos, currentIndex, metadataByKey, navEpoch: epoch } = s
      if (photos.length === 0) return
      // Most urgent first, following the filter and the direction of travel.
      const targets = navWindow(selectVisible(s), currentIndex, s.navDirection).filter(
        i => i >= 0 && i < photos.length
      )
      let cancelled = false

      void (async () => {
        for (const i of targets) {
          if (get().navEpoch !== epoch) return // stale: the user already moved on, a newer run has the new window
          const p = photos[i]
          if (!p) continue
          if (rt.metaQueue.has(p.key)) continue

          // RAW files need a second, deeper pass: the fast bulk scan only captured
          // the embedded thumbnail's size (e.g. 160×120), so re-extract with libraw
          // for the real sensor dimensions. Everything else is done once cached.
          const existing = metadataByKey.get(p.key)
          const rawNeedsDeepDims =
            p.format.category === "raw" && (!existing || existing.megapixels === 0) && !rt.rawDimsDone.has(p.key)
          if (existing && !rawNeedsDeepDims) continue

          rt.metaQueue.add(p.key)
          if (p.format.category === "raw") rt.rawDimsDone.add(p.key)
          try {
            const meta = await extractMetadata(p.file, p.format.category === "raw")
            if (cancelled) return
            rt.metadataCache[p.key] = meta
            set(s => ({ metadataByKey: new Map(s.metadataByKey).set(p.key, meta) }))
            if (rt.rootHandle) persistMetadata(rt.rootHandle, rt.metadataCache)
          } catch (err) {
            console.warn("[Hook] metadata extract failed:", err)
          } finally {
            rt.metaQueue.delete(p.key)
          }
        }
      })()

      return () => {
        cancelled = true
      }
    }
  )

  return { flushMetadata: () => persistMetadata.flush() }
}
