import type { PhotoFile } from "@/core/project"
import type { ViewMode } from "@/shared/stores/view-mode.store"
import type { FileSystemHook } from "@/shared/types/file-system.types"

export interface EditorViewProps {
  fs: FileSystemHook
  /** The project is being closed: the panels play their exit and nothing is clickable. */
  closing?: boolean
}

/** The layout state of the editor: the view mode, the panels and sheets, and which layout the width gives. */
export interface EditorLayout {
  viewMode: ViewMode
  setViewMode: (mode: ViewMode) => void
  filmstripOpen: boolean
  setFilmstripOpen: (open: boolean) => void
  filterOpen: boolean
  setFilterOpen: (open: boolean) => void
  detailsOpen: boolean
  setDetailsOpen: (open: boolean) => void
  /** From 1080 px: folders panel, canvas and details panel side by side. */
  isWide: boolean
  /** From 720 px: the folders panel and the canvas; below it the phone layout. */
  isMid: boolean
  /** Zoomed past the fitted photo: on a phone the strip steps aside. */
  zoomed: boolean
  setZoomed: (zoomed: boolean) => void
  sheet: "folders" | null
  setSheet: (sheet: "folders" | null | ((current: "folders" | null) => "folders" | null)) => void
  /** The details float over the canvas (720 to 1079 px). */
  floatingInfo: boolean
}

/** What the editor derives from the session for one render. */
export interface EditorModel {
  /** The current photo with its lazily extracted metadata merged in. */
  currentPhoto: PhotoFile | null
  currentRawPreview: string | null
  totalPhotos: number
  selectedCount: number
  unsortedCount: number
  sortedCount: number
  allSorted: boolean
  /** The photos in view (the filter only narrows the view). */
  inView: PhotoFile[]
  /** Indices of the photos in view. */
  visible: number[]
  /** Position of the current photo in view, -1 when it is out of view. */
  viewPos: number
  noMatch: boolean
  resetFilter: () => void
  /** The photo that decides a toggle of the selection's marks. */
  selectionLead: PhotoFile | undefined
  /** Sorts the selection if there is one, else the given photo. */
  assignToFolder: (index: number, folderId: string) => Promise<void>
  onSelect: (index: number, mode: "toggle" | "range") => void
  folderCounts: Record<string, number>
}

/** What the viewer is given to prepare the photos around the current one. */
export interface PhotoWindow {
  warmUrls: string[]
  /** Whether a URL warmed recently is not decoded again. */
  warmOnce: boolean
  placeholderUrl: string | null
}
