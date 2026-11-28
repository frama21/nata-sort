import type { ReactNode } from "react"
import { X } from "lucide-react"

import { Button } from "@/shared/components/ui/button"

/**
 * The action bar for the selected items of a grid (design-system/components/SelectionBar): a pill that floats
 * over the bottom centre of the grid area (its parent is `relative`; it stays put while the grid scrolls) (16 px from the bottom, at most 640 px wide) while at least one item
 * is selected. It reads "N selected", then the actions (at most three: the first tonal accent, the others
 * outlined, all small), then a text button with an x that clears the selection (Escape does too).
 * @param props The component props.
 * @param props.countLabel The "N selected" text.
 * @param props.clearLabel Label of the clear button.
 * @param props.onClear Called to clear the selection.
 * @param props.children The actions.
 * @returns The bar.
 */
export const SelectionBar = ({
  countLabel,
  clearLabel,
  onClear,
  children
}: {
  countLabel: string
  clearLabel: string
  onClear: () => void
  children?: ReactNode
}) => (
  <div
    role="region"
    aria-label={countLabel}
    data-slot="selection-bar"
    className="absolute inset-x-0 bottom-4 z-10 mx-auto flex w-fit max-w-[640px] shrink-0 animate-rise items-center gap-3 rounded-lg border border-border bg-surface-raised py-2 pr-2 pl-4 shadow-e1"
  >
    <span className="text-sm font-medium whitespace-nowrap tabular-nums">{countLabel}</span>
    <div className="flex items-center gap-2">{children}</div>
    <Button variant="text" size="small" icon label={clearLabel} kbd="Esc" onClick={onClear}>
      <X />
    </Button>
  </div>
)
