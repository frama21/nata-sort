import type { PhotoFile } from "@/core/project"

export interface UseZoomSyncOptions {
  isZoomed: boolean
  isRaw: boolean
  photo: PhotoFile | null
  onZoomedChange?: (zoomed: boolean) => void
  onRequestFullRaw?: (photoKey: string) => void
}
