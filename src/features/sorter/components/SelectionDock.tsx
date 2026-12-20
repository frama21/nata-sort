import { OneTapSort } from "./MobileActionBar"
import { MarksBar } from "./MarksBar"
import type { MoveMode, SortFolder } from "@/core/project"
import type { CatalogAction, Marks } from "@/core/catalog"

/**
 * The phone grid's dock for a selection: the folder buttons in a dark panel above the bottom bar, and the marks
 * (rating, flag, label) floating over the grid just above it, with no background. Every button acts on all the selected photos, so N selected means N actions. It exists
 * only while photos are selected; without a selection the grid has no dock and no folder row.
 * @param props The component props.
 * @param props.marks The marks shown: those of the photo that decides a toggle (the one in view if selected, else the first).
 * @param props.writable False while the shared catalog is read-only or damaged: the marks are disabled.
 * @param props.onMark Applies a catalog action to the selection.
 * @param props.folders The sort folders.
 * @param props.moveMode Copy or Cut, shown on the folder buttons.
 * @param props.onSortTo Sorts the selection into a folder.
 * @param props.onOpenFolders Opens the folders sheet (to add the first folder).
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
}: {
  marks: Marks
  writable: boolean
  onMark: (action: CatalogAction) => void
  folders: SortFolder[]
  moveMode: MoveMode
  onSortTo: (folderId: string) => void
  onOpenFolders: () => void
}) => (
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
