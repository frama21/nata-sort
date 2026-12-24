import type { SyntheticEvent } from "react"

import type { VideoPlayerState } from "@/core/ports"
import type { PhotoFile } from "@/core/project"

export type VideoFailure = Pick<VideoPlayerState, "reason" | "codec">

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
  isDecoded: boolean
  isVideo: boolean
  /** Why the video cannot be played: the codec this device cannot decode, or a damaged file. */
  videoFailure: VideoFailure | null
  /** A video the browser cannot play: the app's player shows it. */
  ownPlayer: boolean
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
  onVideoMeta: (e: SyntheticEvent<HTMLVideoElement>) => void
  onPlayerFail: (failure: VideoFailure) => void
  onHeldError: () => void
}
