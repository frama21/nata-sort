// The work queue of the decoded previews (RAW, HEIC, TIFF, JPEG 2000): the quick previews of the photos in the window,
// most urgent first, and the eviction of the previews that are too far away.
import { needsDecoder } from "../../media/index.ts"
import { navWindow, keptRawKeys, selectVisible } from "../helpers/index.ts"
import type { SessionContext } from "../types/index.ts"
import type { createRawPreviewService } from "./raw-preview.service.ts"

/**
 * Makes the RAW queue service of a session. It registers the watchers that start the decodes and let the far
 * previews go, so it is made after the navigation service (the watchers see the new epoch).
 * @param ctx - What the services of the session share.
 * @param deps - The RAW preview service.
 * @param deps.rawPreview - Decodes and schedules.
 * @returns Nothing: the work follows the state.
 */
export const createRawQueueService = (
  ctx: SessionContext,
  deps: { rawPreview: ReturnType<typeof createRawPreviewService> }
) => {
  const { get, set, watch, emit, rt } = ctx
  const { decodeEmbeddedRaw, scheduleFullRaw, clearFullTimer } = deps.rawPreview
  let rawPumping = false
  let rawLaneBusy = false

  // The embedded previews of the RAW photos in the window, most urgent first, one at a time. Every round reads the
  // window again, so a photo the user moved away from is never started and the order follows the direction of travel.
  const pumpRaw = async () => {
    if (rawPumping) return
    rawPumping = true
    try {
      for (;;) {
        const s = get()
        // Strict priority: no neighbour starts while the photo in view still waits for its own preview (its lane is on
        // it); the lane calls `pumpRaw` again when it ends, success or failure. A decode that is already running cannot
        // be cancelled, but this re-read after it keeps the old position's next items from starting.
        const current = s.photos[s.currentIndex]
        if (
          current &&
          needsDecoder(current.format) &&
          !rt.rawEmbeddedDone.has(current.key) &&
          !rt.failedRawDecodes.has(current.key)
        )
          return
        const photo = navWindow(selectVisible(s), s.currentIndex, s.navDirection)
          .map(i => s.photos[i])
          .find(
            p =>
              p &&
              needsDecoder(p.format) &&
              !rt.rawEmbeddedDone.has(p.key) &&
              !rt.failedRawDecodes.has(p.key) &&
              !rt.rawInFlight.has(p.key)
          )
        if (!photo) return
        rt.rawInFlight.add(photo.key)
        try {
          await decodeEmbeddedRaw(photo)
        } finally {
          rt.rawInFlight.delete(photo.key)
        }
        scheduleFullRaw()
      }
    } finally {
      rawPumping = false
    }
  }

  // The photo in view has a lane of its own, so a neighbour that is still being decoded when the user jumps (a decode
  // cannot be cancelled) never makes the photo in view wait for it.
  const startCurrentRaw = () => {
    if (rawLaneBusy) return // one at a time: when it ends, whatever is in view then is started
    const s = get()
    const photo = s.photos[s.currentIndex]
    if (
      !photo ||
      !needsDecoder(photo.format) ||
      rt.rawEmbeddedDone.has(photo.key) ||
      rt.failedRawDecodes.has(photo.key) ||
      rt.rawInFlight.has(photo.key)
    )
      return
    rawLaneBusy = true
    rt.rawInFlight.add(photo.key)
    void decodeEmbeddedRaw(photo).finally(() => {
      rawLaneBusy = false
      rt.rawInFlight.delete(photo.key)
      scheduleFullRaw()
      startCurrentRaw()
      void pumpRaw()
    })
  }

  watch(
    s => [s.currentIndex, s.photos, s.rawRetryTick, s.navEpoch, s.navDirection],
    () => {
      startCurrentRaw()
      void pumpRaw()
      scheduleFullRaw()
      return clearFullTimer
    }
  )

  // A RAW preview outside the window and further than RAW_KEPT_AROUND photos from the one in view is let go (its URL
  // revoked, its bookkeeping forgotten so the photo decodes again when the user comes back). The photo in view is kept.
  // Registered after the navigation watcher, so it sees the new epoch.
  watch(
    s => [s.currentIndex, s.photos, s.navEpoch, s.navDirection, s.filter],
    s => {
      if (s.rawPreviewUrls.size === 0) return
      const keep = keptRawKeys(s)
      const gone = [...s.rawPreviewUrls].filter(([key]) => !keep.has(key))
      if (gone.length === 0) return
      const next = new Map(s.rawPreviewUrls)
      for (const [key, url] of gone) {
        emit({ type: "urlRevoked", url })
        next.delete(key)
        rt.rawPreviewKeys.delete(key)
        rt.rawEmbeddedDone.delete(key)
        rt.rawSoft.delete(key)
        rt.rawFullKeys.delete(key)
      }
      set({ rawPreviewUrls: next })
    }
  )
}
