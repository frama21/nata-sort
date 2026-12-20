import { useEffect, useRef } from "react"

import type { UseZoomSyncOptions } from "../types"

/**
 * Tells the parent when the photo is zoomed, and asks once per RAW for its full decode when it is zoomed past 1x
 * (the embedded preview runs out of pixels there).
 */
export const useZoomSync = ({ isZoomed, isRaw, photo, onZoomedChange, onRequestFullRaw }: UseZoomSyncOptions) => {
  useEffect(() => {
    onZoomedChange?.(isZoomed)
    return () => onZoomedChange?.(false)
  }, [isZoomed, onZoomedChange])

  const fullAsked = useRef<string | null>(null)
  useEffect(() => {
    if (!isZoomed || !isRaw || !photo || fullAsked.current === photo.key) return
    fullAsked.current = photo.key
    onRequestFullRaw?.(photo.key)
  }, [isZoomed, isRaw, photo, onRequestFullRaw])
}
