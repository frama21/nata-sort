import * as React from "react"
import { Tooltip } from "@base-ui/react/tooltip"

import { Kbd } from "@/shared/components/ui/kbd"
import { cn } from "@/shared/lib/utils"

// Tooltip with a tail (design-system/components/Tooltip), on Base UI: it opens after 300 ms of mouse
// hover or at once on keyboard focus, flips to the opposite side when there is no room and shifts to
// stay 8 px from the screen edge. A second tooltip opening within 300 ms of one closing (moving along a
// toolbar) shows at once, without animation. Touch never shows it: a label that matters must be in the UI.

/** Wrap the app once so neighbouring tooltips share the 300 ms delay. */
function TooltipProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Tooltip.Provider delay={300} closeDelay={0} timeout={300}>
      {children}
    </Tooltip.Provider>
  )
}

type TooltipSide = "top" | "right" | "bottom" | "left"

interface WithTooltipProps {
  label: React.ReactNode
  /** A keyboard shortcut to show next to the label, e.g. "Ctrl Z". */
  kbd?: string
  /** Preferred side; flips automatically when there is no room. Defaults to above the control. */
  side?: TooltipSide
  /** A single interactive element (a Button, etc.) the tooltip describes. */
  children: React.ReactElement<{ className?: string }>
  /** Classes added to the control itself, e.g. to position it. */
  className?: string
  /**
   * False for a control that receives focus by itself (a dialog's close button, focused when the dialog
   * opens): its tooltip then opens on hover only, so it doesn't pop up on open and eat the first Escape.
   */
  openOnFocus?: boolean
}

/** Shows `label` on hover/focus of its single child. */
function WithTooltip({
  label,
  kbd,
  side = "top",
  children,
  className,
  openOnFocus = true
}: Readonly<WithTooltipProps>) {
  return (
    <Tooltip.Root
      onOpenChange={
        openOnFocus
          ? undefined
          : (open, details) => {
              if (open && details.reason === "trigger-focus") details.cancel()
            }
      }
    >
      <Tooltip.Trigger
        render={React.cloneElement(children, { className: cn(children.props.className, className) })}
      />
      <Tooltip.Portal>
        <Tooltip.Positioner side={side} sideOffset={8} collisionPadding={8} className="z-(--z-popover)">
          <Tooltip.Popup
            data-slot="tooltip"
            className="pointer-events-none flex max-w-80 origin-(--transform-origin) items-center gap-2 rounded-md border border-border bg-surface-raised px-2.5 py-1 text-xs font-medium text-foreground shadow-e1 transition-[opacity,scale] duration-(--dur-fast) ease-(--ease-out) data-ending-style:scale-[calc(1-0.04*var(--motion))] data-ending-style:opacity-0 data-instant:transition-none data-starting-style:scale-[calc(1-0.04*var(--motion))] data-starting-style:opacity-0"
          >
            {label}
            {kbd && <Kbd>{kbd}</Kbd>}
            <Tooltip.Arrow className="size-2 rotate-45 border-border bg-surface-raised data-[side=bottom]:-top-1 data-[side=bottom]:border-t data-[side=bottom]:border-l data-[side=left]:-right-1 data-[side=left]:border-t data-[side=left]:border-r data-[side=right]:-left-1 data-[side=right]:border-b data-[side=right]:border-l data-[side=top]:-bottom-1 data-[side=top]:border-r data-[side=top]:border-b" />
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

export { TooltipProvider, WithTooltip }
