import { MarksBar } from "@/features/catalog"

import type { SelectionDockProps } from "../types"
import { OneTapSort } from "./OneTapSort"

/**
 * The phone grid's dock for a selection: the folder buttons in a dark panel above the bottom bar, and the marks
 * (rating, flag, label) floating over the grid just above it, with no background. Every button acts on all the selected photos, so N selected means N actions. It exists
 * only while photos are selected; without a selection the grid has no dock and no folder row.
 * @returns The dock.
 */
export const SelectionDock = ({
  marks,
  writable,
  onMark,
  folders,
  moveMode,
  onSortTo,
  onOpenFolders
}: SelectionDockProps) => (
  <div data-slot="selection-dock" className="relative -mx-3 -mt-3 shrink-0 animate-slide-in-bottom">
    {/* The marks float over the bottom of the grid with no band behind them (only the groups' own boxes, with a
        shadow so they read over any photo); the folder buttons below sit on the dark panel. */}
    <div className="pointer-events-none absolute inset-x-0 bottom-full px-3 pb-2 [&_[role=radiogroup]]:pointer-events-auto [&_[role=group]]:pointer-events-auto [&>div]:min-h-0 [&_[role=radiogroup]]:shadow-e2 [&_[role=group]]:shadow-e2">
      <MarksBar marks={marks} writable={writable} onAction={onMark} />
    </div>
    <div className="border-t border-border bg-surface px-3 pb-1">
      <OneTapSort folders={folders} moveMode={moveMode} onSortTo={onSortTo} onOpenFolders={onOpenFolders} />
    </div>
  </div>
)
