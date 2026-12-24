import type { ReactNode } from "react"

import type { PhotoFile } from "@/core/project"

export interface ContentViewerProps {
  photo: PhotoFile | null
  currentIndex: number
  totalPhotos: number
  currentFolder: { name: string; color: string } | null
  rawPreviewUrl: string | null
  /** True when this RAW's preview could not be decoded (so "pending" and "failed" can be told apart). */
  rawFailed: boolean
  /** It failed because this device has no decoder for the picture (HEIC). */
  rawUnsupported?: boolean
  /** Preview URLs of the photos worth decoding ahead of time, most urgent first (plain images only). */
  warmUrls: string[]
  /** Photos already warmed recently are not decoded again (small photos); big ones are decoded at every step. */
  warmOnce?: boolean
  /** A small thumbnail of the photo, shown blurred while the real one is not decoded yet (a far jump). */
  placeholderUrl?: string | null
  onNavigate: (direction: "next" | "prev") => void
  onAssign: (index: number, shortcut: string) => void
  onJumpUnsorted: () => void
  onUndo: () => void
  onPreviewError: (photoKey: string) => void
  /** Retries a RAW decode that failed. */
  onRetryRaw: (photoKey: string) => void
  /** Asks for the full-quality decode of a RAW; called once per photo, when the user zooms past 1x. */
  onRequestFullRaw?: (photoKey: string) => void
  /** Controls laid over the bottom of the photo (a phone's marks): the photo fills the whole area behind them, and
   * they fade out while it is zoomed in. */
  overlay?: ReactNode
  /** Called when the photo is zoomed past the fitted size, or back to it (the editor hides its strip meanwhile). */
  onZoomedChange?: (zoomed: boolean) => void
}
