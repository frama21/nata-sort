import type { ReactNode, RefObject } from "react"

import type { PhotoFile } from "@/core/project"
import type { ZoomPan } from "../../../types"
import type { Loupe, LoupeState } from "./loupe.types"
import type { PhotoLoad } from "./photo-load.types"

export interface ViewerHeadProps {
  photo: PhotoFile
  currentFolder: { name: string; color: string } | null
}

export interface LoupeLensProps {
  loupe: LoupeState
  url: string
}

export interface PhotoOverlayProps {
  isZoomed: boolean
  children: ReactNode
}

export interface ZoomStageProps {
  photo: PhotoFile
  load: PhotoLoad
  zoom: ZoomPan
  loupe: Loupe
  imgRef: RefObject<HTMLImageElement | null>
  /** The CSS `translate` that lifts the fitted photo above the overlay, if any. */
  lift: string | undefined
}

export interface ViewerMediaProps extends ZoomStageProps {
  /** Retries a RAW decode that failed. */
  onRetryRaw: (photoKey: string) => void
  rawUnsupported: boolean
}
