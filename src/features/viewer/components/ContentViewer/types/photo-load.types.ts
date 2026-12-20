import type { SyntheticEvent } from "react"

import type { PhotoFile } from "@/core/project"

export interface UsePhotoLoadOptions {
  photo: PhotoFile | null
  rawPreviewUrl: string | null
  rawFailed: boolean
  placeholderUrl: string | null
  onPreviewError: (photoKey: string) => void
}

/** The last photo that finished showing. */
export interface ShownPhoto {
  key: string
  url: string
}

/** Load state of the photo in view, what it is derived from, and the handlers of its `<img>` and `<video>`. */
export interface PhotoLoad {
  isRaw: boolean
  isVideo: boolean
  hasPreview: boolean
  displayUrl: string | null
  /** A RAW with no preview yet that has not failed is still being decoded. */
  rawPending: boolean
  imgLoaded: boolean
  loadFailed: boolean
  /** Width / height of the photo in view. */
  ratio: number
  /** The previous photo, kept under this one until it is ready. */
  held: ShownPhoto | null
  /** The small blurred thumbnail shown until the real photo is decoded. */
  placeholder: string | null
  retryLoad: () => void
  onImgLoad: (e: SyntheticEvent<HTMLImageElement>) => void
  onImgError: () => void
  onVideoError: () => void
  onHeldError: () => void
}
