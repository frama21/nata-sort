import type { CSSProperties, MouseEvent, TouchEvent } from "react"

export interface UseZoomPanOptions {
  /** Reset zoom/pan whenever this changes (e.g. the current photo key). */
  resetKey: string | undefined
  onSwipeLeft: () => void
  onSwipeRight: () => void
}

/** What `useZoomPan` gives back: the container ref, the values to style the photo with, and the event handlers. */
export interface ZoomPan {
  bindContainer: (el: HTMLDivElement | null) => void
  scale: number
  isZoomed: boolean
  transform: string
  transition: string
  touchAction: NonNullable<CSSProperties["touchAction"]>
  reset: () => void
  zoomIn: () => void
  zoomOut: () => void
  handlers: {
    onMouseDown: (e: MouseEvent) => void
    onMouseMove: (e: MouseEvent) => void
    onMouseUp: () => void
    onMouseLeave: () => void
    onDoubleClick: () => void
    onTouchStart: (e: TouchEvent) => void
    onTouchMove: (e: TouchEvent) => void
    onTouchEnd: (e: TouchEvent) => void
  }
}
