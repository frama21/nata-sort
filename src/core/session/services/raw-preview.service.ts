// Decoded previews, for every format the browser cannot show (named "raw" after the first of them): making one (for a
// RAW the embedded JPEG, or the slow full libraw decode), keeping the ones near the photo in view, and letting the rest
// go. The first preview is quick, so the photos around the current one get it ahead of time.
// The full decode runs only for a photo that stayed in view for `FULL_RAW_DELAY_MS` with a preview that is not sharp,
// or when the viewer asks for it (the user zoomed in).
import { needsDecoder } from "../../media/index.ts"
import { coreConfig } from "../../ports/index.ts"
import type { PhotoFile } from "../../project/index.ts"
import { FULL_RAW_DELAY_MS } from "../constants/index.ts"
import { keptRawKeys } from "../helpers/index.ts"
import type { SessionContext } from "../types/index.ts"

/**
 * Makes the RAW preview service of a session.
 * @param ctx - What the services of the session share.
 * @returns Decoding and letting go of RAW previews.
 */
export const createRawPreviewService = (ctx: SessionContext) => {
  const { get, set, emit, rt } = ctx
  let rawFullTimer: ReturnType<typeof setTimeout> | undefined
  let rawFullTimerKey: string | undefined

  // BLOB URL LIFECYCLE: the app revokes what the session lets go of.
  const revokeAllUrls = () => {
    emit({ type: "photoUrlsCleared" })
    const { rawPreviewUrls, rawThumbUrls } = get()
    rawPreviewUrls.forEach(url => emit({ type: "urlRevoked", url }))
    rawThumbUrls.forEach(url => emit({ type: "urlRevoked", url }))
    set({ rawPreviewUrls: new Map(), rawThumbUrls: new Map() })
    rt.rawPreviewKeys.clear()
    rt.rawEmbeddedDone.clear()
    rt.rawSoft.clear()
    rt.rawFullKeys.clear()
    rt.rawThumbKeys.clear()
    rt.rawThumbQueue.clear()
    rt.rawThumbEpoch++
  }

  const isCurrentRaw = (key: string) => {
    const s = get()
    return s.photos[s.currentIndex]?.key === key
  }
  const inRawWindow = (key: string) => keptRawKeys(get()).has(key)
  // `unsupported`: this device cannot decode the picture's codec, which the viewer says instead of a plain failure.
  const failRaw = (key: string, unsupported = false) => {
    rt.failedRawDecodes.add(key)
    set(s => ({
      rawFailedKeys: new Set(rt.failedRawDecodes),
      rawUnsupportedKeys: unsupported ? new Set(s.rawUnsupportedKeys).add(key) : s.rawUnsupportedKeys
    }))
  }
  // Shows a decoded preview, replacing (and revoking) an older one. A photo that left the window while it was being
  // decoded is not worth the memory: its URL is let go.
  const storeRawPreview = (key: string, url: string): boolean => {
    if (!inRawWindow(key)) {
      emit({ type: "urlRevoked", url })
      return false
    }
    const old = get().rawPreviewUrls.get(key)
    if (old) emit({ type: "urlRevoked", url: old })
    rt.rawPreviewKeys.add(key)
    set(s => ({ rawPreviewUrls: new Map(s.rawPreviewUrls).set(key, url) }))
    rt.failedRawDecodes.delete(key)
    return true
  }
  // Runs `decode` for a RAW photo; the spinner state (`isDecodingRaw`) covers the photo in view only.
  const withRawSpinner = async (key: string, decode: () => Promise<void>) => {
    const current = isCurrentRaw(key)
    if (current) {
      rt.rawDecodeQueue.add(key)
      set({ isDecodingRaw: true })
    }
    try {
      await decode()
    } finally {
      if (current) {
        rt.rawDecodeQueue.delete(key)
        set({ isDecodingRaw: false })
      }
    }
  }

  const decodeEmbeddedRaw = (photo: PhotoFile) =>
    withRawSpinner(photo.key, async () => {
      const { key } = photo
      try {
        const res = await coreConfig().decoder?.decodeRaw(photo.file)
        if (res === "unsupported") {
          rt.rawEmbeddedDone.add(key)
          failRaw(key, true)
        } else if (!res) {
          // Nothing to show yet: the full decode may still find a picture.
          rt.rawEmbeddedDone.add(key)
          rt.rawSoft.add(key)
        } else if (storeRawPreview(key, res.url)) {
          rt.rawEmbeddedDone.add(key)
          if (!res.sharp) rt.rawSoft.add(key)
        }
      } catch (err) {
        console.error("[Hook] RAW decode failed:", err)
        rt.rawEmbeddedDone.add(key)
        rt.rawSoft.add(key)
        if (isCurrentRaw(key)) failRaw(key)
      }
    })

  const decodeFullRaw = async (photo: PhotoFile) => {
    const { key } = photo
    if (rt.rawFullKeys.has(key)) return
    rt.rawFullKeys.add(key)
    await withRawSpinner(key, async () => {
      try {
        const res = await coreConfig().decoder?.decodeRaw(photo.file, { full: true })
        if (res === "unsupported") {
          if (!rt.rawPreviewKeys.has(key)) failRaw(key, true)
        } else if (res) {
          if (!storeRawPreview(key, res.url)) rt.rawFullKeys.delete(key)
        } else if (!rt.rawPreviewKeys.has(key)) failRaw(key)
      } catch (err) {
        console.error("[Hook] full RAW decode failed:", err)
        if (!rt.rawPreviewKeys.has(key)) failRaw(key)
      }
    })
  }

  const clearFullTimer = () => {
    clearTimeout(rawFullTimer)
    rawFullTimerKey = undefined
  }
  // Once the photo in view has a preview that is not sharp and has stayed put for FULL_RAW_DELAY_MS, decode it fully.
  const scheduleFullRaw = () => {
    const s = get()
    const photo = s.photos[s.currentIndex]
    if (!photo || rawFullTimerKey === photo.key) return
    if (!rt.rawSoft.has(photo.key) || rt.rawFullKeys.has(photo.key) || rt.failedRawDecodes.has(photo.key)) return
    rawFullTimerKey = photo.key
    rawFullTimer = setTimeout(() => {
      rawFullTimerKey = undefined
      void decodeFullRaw(photo)
    }, FULL_RAW_DELAY_MS)
  }

  // The viewer asks for the full decode of a RAW (the user zoomed past 1x). Only once per photo, and only when there
  // is already a preview to improve.
  const requestFullRaw = (photoKey: string) => {
    const photo = get().photos.find(p => p.key === photoKey)
    if (photo && needsDecoder(photo.format) && rt.rawPreviewKeys.has(photoKey)) void decodeFullRaw(photo)
  }

  const retryRawDecode = (photoKey: string) => {
    rt.failedRawDecodes.delete(photoKey)
    rt.rawEmbeddedDone.delete(photoKey)
    rt.rawSoft.delete(photoKey)
    rt.rawFullKeys.delete(photoKey)
    set(s => ({
      rawFailedKeys: new Set(rt.failedRawDecodes),
      rawUnsupportedKeys: new Set([...s.rawUnsupportedKeys].filter(key => key !== photoKey)),
      rawRetryTick: s.rawRetryTick + 1
    }))
  }

  // Recreate a photo's object URL after an <img> load error. A fresh URL forces
  // the browser to re-fetch/re-decode (some large images fail the first decode).
  const recreatePreviewUrl = (photoKey: string) =>
    set(s => ({
      photos: s.photos.map(p => {
        if (p.key !== photoKey || !p.format.previewable) return p
        emit({ type: "photoUrlDropped", photo: p })
        return { ...p }
      })
    }))

  return {
    revokeAllUrls,
    decodeEmbeddedRaw,
    scheduleFullRaw,
    clearFullTimer,
    requestFullRaw,
    retryRawDecode,
    recreatePreviewUrl
  }
}
