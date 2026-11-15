import { Maximize, Minus, PanelRight, Plus } from "lucide-react"

import { Button } from "@/shared/components/ui/button"

/**
 * The canvas toolbar (design-system/components/CanvasToolbar): one pill at the bottom right of the canvas
 * (12 px from the edges, 40 px high, a 1 px outline, a soft shadow) with the view tools as small text icon
 * buttons: zoom out, the zoom percentage (tabular; pressing it goes back to 100%), zoom in, fit to screen and,
 * between 720 and 1079 px wide, a button that shows the details panel. Groups are told apart by a 20 px line.
 * @param props The component props.
 * @param props.zoomPercent The zoom as a percentage; 100 is the fitted photo.
 * @param props.zoomOutLabel Label of the zoom-out button.
 * @param props.zoomInLabel Label of the zoom-in button.
 * @param props.fitLabel Label of the fit button, also the label of the percentage.
 * @param props.canZoomOut Whether zooming out does anything.
 * @param props.onZoomOut Called to zoom out.
 * @param props.onZoomIn Called to zoom in.
 * @param props.onFit Called to go back to the fitted photo.
 * @param props.details When given, the details button: its label, whether the panel is open, and what it does.
 * @param props.details.label Label of the button.
 * @param props.details.open Whether the details panel is open.
 * @param props.details.onToggle Called to open or close the panel.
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
  details
}: {
  zoomPercent: number
  zoomOutLabel: string
  zoomInLabel: string
  fitLabel: string
  canZoomOut: boolean
  onZoomOut: () => void
  onZoomIn: () => void
  onFit: () => void
  details?: { label: string; open: boolean; onToggle: () => void }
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
      className="absolute right-3 bottom-3 z-10 flex h-10 items-center gap-0.5 rounded-lg border border-border bg-surface-raised p-1 shadow-e1 max-[719px]:hidden"
    >
      <Button variant="text" size="small" icon label={zoomOutLabel} disabled={!canZoomOut} onClick={onZoomOut}>
        <Minus />
      </Button>
      <button
        type="button"
        onClick={onFit}
        aria-label={fitLabel}
        className="min-w-11 rounded-md py-1 text-center text-xs text-muted-foreground tabular-nums hover:text-foreground"
      >
        {zoomPercent}%
      </button>
      <Button variant="text" size="small" icon label={zoomInLabel} onClick={onZoomIn}>
        <Plus />
      </Button>
      <Button variant="text" size="small" icon label={fitLabel} onClick={onFit}>
        <Maximize />
      </Button>
      {details && (
        <>
          <span aria-hidden className="mx-1 h-5 w-px bg-border" />
          <Button
            variant="text"
            size="small"
            icon
            label={details.label}
            aria-expanded={details.open}
            onClick={details.onToggle}
          >
            <PanelRight />
          </Button>
        </>
      )}
    </div>
  )
}
