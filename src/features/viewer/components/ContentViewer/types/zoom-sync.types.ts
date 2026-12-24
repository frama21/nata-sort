import type { PhotoFile } from "@/core/project"

export interface UseZoomSyncOptions {
  isZoomed: boolean
  isDecoded: boolean
  photo: PhotoFile | null
  onZoomedChange?: (zoomed: boolean) => void
  onRequestFullRaw?: (photoKey: string) => void
}
