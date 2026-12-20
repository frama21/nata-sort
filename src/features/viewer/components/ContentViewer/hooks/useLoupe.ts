import { useState, type MouseEvent, type RefObject } from "react"

import type { Loupe, LoupeState } from "../types"

/**
 * The desktop hover loupe: tracks the cursor position over the drawn photo, and drops it when the photo changes.
 * @param imgRef - The photo's `<img>`.
 * @param resetKey - Changes with the photo in view.
 * @returns The loupe position (or null) and the handlers for the image's mouse events.
 */
export const useLoupe = (imgRef: RefObject<HTMLImageElement | null>, resetKey: string | undefined): Loupe => {
  const [loupe, setLoupe] = useState<LoupeState | null>(null)
  const [trackedKey, setTrackedKey] = useState(resetKey)
  if (resetKey !== trackedKey) {
    setTrackedKey(resetKey)
    setLoupe(null)
  }

  const updateLoupe = (e: MouseEvent<HTMLImageElement>) => {
    const img = imgRef.current
    if (!img) return
    const rect = img.getBoundingClientRect()
    // The element is `object-contain`: the photo is drawn centred inside its box with empty bands on two
    // sides, so measure the drawn photo, not the box (else the loupe stretches it and shows the wrong spot).
    const scale = img.naturalWidth ? Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight) : 1
    const w = img.naturalWidth ? img.naturalWidth * scale : rect.width
    const h = img.naturalHeight ? img.naturalHeight * scale : rect.height
    const x = e.clientX - (rect.left + (rect.width - w) / 2)
    const y = e.clientY - (rect.top + (rect.height - h) / 2)
    // Over an empty band there is nothing to magnify.
    if (x < 0 || y < 0 || x > w || y > h) return setLoupe(null)
    setLoupe({ x, y, w, h, cx: e.clientX, cy: e.clientY })
  }

  return { loupe, updateLoupe, hideLoupe: () => setLoupe(null) }
}
