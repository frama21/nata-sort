import type { CatalogAction, Marks } from "@/core/catalog"
import type { MoveMode, SortFolder } from "@/core/project"
import type { ViewMode } from "@/shared/stores/view-mode.store"

export interface BatchActionBarProps {
  count: number
  folders: SortFolder[]
  moveMode: MoveMode
  onAssignFolder: (folderId: string) => void
  onClear: () => void
}

export interface OneTapSortProps {
  folders: SortFolder[]
  moveMode: MoveMode
  onSortTo: (folderId: string) => void
  onOpenFolders: () => void
}

export interface MobileActionBarProps {
  viewMode: ViewMode
  currentIndex: number
  totalPhotos: number
  selectedCount: number
  onNavigate: (direction: "next" | "prev") => void
  /** Opens the folders sheet, where each folder has its Sort button and the first folder is created. */
  onOpenFolders: () => void
  onToggleView: () => void
  onClearSelection: () => void
  /** The project is closing: fade the bar away. */
  leaving?: boolean
}

export interface SelectionDockProps extends OneTapSortProps {
  /** The marks shown: those of the photo that decides a toggle (the one in view if selected, else the first). */
  marks: Marks
  /** False while the shared catalog is read-only or damaged: the marks are disabled. */
  writable: boolean
  /** Applies a catalog action to the selection. */
  onMark: (action: CatalogAction) => void
}
