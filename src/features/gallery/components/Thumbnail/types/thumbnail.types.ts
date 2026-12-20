import type { ReactNode } from "react"

import type { Marks } from "@/core/catalog"
import type { PhotoFile } from "@/core/project"
import type { FolderMeta } from "../../../types"

export interface ThumbnailProps {
  photo: PhotoFile
  index: number
  isCurrent: boolean
  isSelected: boolean
  /** Sort status shown as a colored badge, or null when unsorted. */
  folderMeta: FolderMeta | null
  rawPreviewUrl?: string | null
  /** Rating, label and flag from the shared catalog; no data shows no chips. */
  marks?: Marks
  /** "sm" for the filmstrip (96 px high, 64 px on phones: NATA's larger items), "md" for the grid (every cell 3:2). */
  size?: "sm" | "md"
  onOpen: (index: number) => void
  /**
   * Selecting (design-system/components/MediaThumbnail, NATA exception): a click opens the photo, and the
   * check button at the top left toggles it. Shift + click selects a range and Ctrl or ⌘ + click toggles;
   * on touch a long press selects as well.
   */
  onSelect: (index: number, mode: "toggle" | "range") => void
}

export interface ThumbImageProps {
  src: string
  /** Shown instead of the image when it cannot be decoded. */
  fallback: ReactNode
}

export interface UseLongPressOptions {
  index: number
  onOpen: (index: number) => void
  onSelect: (index: number, mode: "toggle" | "range") => void
}

export interface FolderChipProps {
  folderMeta: FolderMeta
}

export interface ThumbMarksProps {
  marks: Marks
}
