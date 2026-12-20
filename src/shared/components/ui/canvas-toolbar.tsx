import { Maximize, Minus, Plus } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"

/**
 * The canvas toolbar (design-system/components/CanvasToolbar): one pill at the bottom right of the canvas
 * (12 px from the edges, 40 px high, a 1 px outline, a soft shadow) with the view tools as small text icon
 * buttons: zoom out, the zoom percentage (tabular; pressing it goes back to 100%), zoom in and fit to screen.
 * NATA opens the details from the help menu, not from here.
 * @param props The component props.
 * @param props.zoomPercent The zoom as a percentage; 100 is the fitted photo.
 * @param props.zoomOutLabel Label of the zoom-out button.
 * @param props.zoomInLabel Label of the zoom-in button.
 * @param props.fitLabel Label of the fit button, also the label of the percentage.
 * @param props.canZoomOut Whether zooming out does anything.
 * @param props.onZoomOut Called to zoom out.
 * @param props.onZoomIn Called to zoom in.
 * @param props.onFit Called to go back to the fitted photo.
 * @param props.className Extra classes (the viewer hides it on a phone while the photo is fitted).
 * @returns The toolbar.
 */
export const CanvasToolbar = ({
  zoomPercent,
  zoomOutLabel,
  zoomInLabel,
  fitLabel,
  canZoomOut,
  onZoomOut,
  onZoomIn,
  onFit,
  className
}: {
  zoomPercent: number
  zoomOutLabel: string
  zoomInLabel: string
  fitLabel: string
  canZoomOut: boolean
  onZoomOut: () => void
  onZoomIn: () => void
  onFit: () => void
  className?: string
}) => {
  return (
    <div
      role="toolbar"
      data-slot="canvas-toolbar"
      aria-label={zoomInLabel}
      // Stops the canvas's own pan and zoom gestures from starting on the toolbar.
      onMouseDown={e => e.stopPropagation()}
      onTouchStart={e => e.stopPropagation()}
      onDoubleClick={e => e.stopPropagation()}
      className={cn(
        "absolute right-3 bottom-3 z-10 flex h-10 items-center gap-0.5 rounded-lg border border-border bg-surface-raised p-1 shadow-e1",
        className
      )}
    >
      <Button
        variant="text"
        size="small"
        icon
        className="pointer-coarse:min-h-8 pointer-coarse:min-w-8"
        label={zoomOutLabel}
        disabled={!canZoomOut}
        onClick={onZoomOut}
      >
        <Minus />
      </Button>
      <button
        type="button"
        onClick={onFit}
        aria-label={fitLabel}
        className="min-w-11 rounded-md py-1 text-center pointer-coarse:min-h-8 text-xs text-muted-foreground tabular-nums hover:text-foreground"
      >
        {zoomPercent}%
      </button>
      <Button
        variant="text"
        size="small"
        icon
        className="pointer-coarse:min-h-8 pointer-coarse:min-w-8"
        label={zoomInLabel}
        onClick={onZoomIn}
      >
        <Plus />
      </Button>
      <Button
        variant="text"
        size="small"
        icon
        className="pointer-coarse:min-h-8 pointer-coarse:min-w-8"
        label={fitLabel}
        onClick={onFit}
      >
        <Maximize />
      </Button>
    </div>
  )
}
