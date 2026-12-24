import { useState, type SyntheticEvent } from "react"

import { needsDecoder, needsVideoEngine } from "@/core/media"
import { coreConfig } from "@/core/ports"
import { photoUrl } from "@/shared/lib/photo-url"
import type { PhotoLoad, ShownPhoto, UsePhotoLoadOptions, VideoFailure } from "../types"

/**
 * The load state of the photo in view: the automatic retries, the failure, the photo held under the next one while it
 * decodes, and the values the view derives from the photo and its preview.
 * @returns The state, what is derived from it, and the handlers of the photo's `<img>` and `<video>`.
 */
export const usePhotoLoad = ({
  photo,
  rawPreviewUrl,
  rawFailed,
  placeholderUrl,
  onPreviewError
}: UsePhotoLoadOptions): PhotoLoad => {
  const [imgLoaded, setImgLoaded] = useState(false)
  const [imgRetries, setImgRetries] = useState(0)
  // Set once the automatic retries are used up (or a video cannot play); shows the error with a manual retry.
  const [loadFailed, setLoadFailed] = useState(false)
  // The browser gave the video up: the platform's player takes over.
  const [browserGaveUp, setBrowserGaveUp] = useState(false)
  const [videoFailure, setVideoFailure] = useState<VideoFailure | null>(null)
  // The last photo that finished showing. It stays on screen, under a loading chip, while the next one
  // loads or decodes, and the new photo replaces it at once (no blank or skeleton flash between photos).
  const [shown, setShown] = useState<ShownPhoto | null>(null)
  const [trackedKey, setTrackedKey] = useState(photo?.key)
  // Width / height of the photo in view, for lifting it above the overlay (see LIFT).
  const [ratio, setRatio] = useState(1.5)

  // Reset load/retry state when the displayed photo changes (render-phase reset
  // per React's "adjusting state when a prop changes" pattern).
  if (photo?.key !== trackedKey) {
    setTrackedKey(photo?.key)
    setImgLoaded(false)
    setImgRetries(0)
    setLoadFailed(false)
    setBrowserGaveUp(false)
    setVideoFailure(null)
    if (photo?.format.category === "video") setShown(null) // nothing to hold under a video
  }

  // The browser cannot show the file, so its preview comes from the platform's decoder.
  const isDecoded = photo ? needsDecoder(photo.format) : false
  const photoSrc = photo ? photoUrl(photo) : null
  const hasPreview = Boolean(photoSrc) || rawPreviewUrl !== null
  const displayUrl = photoSrc || rawPreviewUrl
  const isVideo = photo?.format.category === "video"
  const hasPlayer = Boolean(coreConfig().decoder?.openVideo)
  const ownPlayer = isVideo && hasPlayer && (browserGaveUp || needsVideoEngine(photo!.name))
  const failVideo = (failure: VideoFailure) => {
    setVideoFailure(failure)
    setLoadFailed(true)
  }
  // Without a player of its own the app only knows that this device's browser cannot.
  const onVideoError = () => (hasPlayer ? setBrowserGaveUp(true) : failVideo({ reason: "unsupported" }))
  // A file to decode with no preview yet that has not failed is still being decoded.
  const rawPending = isDecoded && !hasPreview && !rawFailed
  const held = !isVideo && shown && shown.key !== photo?.key ? shown : null
  const placeholder = imgLoaded ? null : placeholderUrl

  const retryLoad = () => {
    if (!photo) return
    setLoadFailed(false)
    setVideoFailure(null)
    setImgLoaded(false)
    setImgRetries(0)
    onPreviewError(photo.key) // fresh object URL forces a re-decode
  }

  // `load` can fire before the bitmap is decoded; show the photo only once it can paint,
  // or it would appear blank first. Once shown it is the one held under the next photo.
  const onImgLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    if (img.naturalWidth > 0 && img.naturalHeight > 0) setRatio(img.naturalWidth / img.naturalHeight)
    void img
      .decode()
      .catch(() => {})
      .finally(() => {
        if (!img.isConnected) return
        setImgLoaded(true)
        if (displayUrl) setShown({ key: photo!.key, url: displayUrl })
      })
  }

  // Some large images fail the first decode; recreate the object URL and retry instead of needing a manual reload.
  const onImgError = () => {
    if (!isDecoded && imgRetries < 2) {
      setImgRetries(r => r + 1)
      onPreviewError(photo!.key)
    } else {
      setShown(null)
      setLoadFailed(true)
    }
  }

  return {
    isDecoded,
    isVideo,
    ownPlayer,
    hasPreview,
    displayUrl,
    rawPending,
    imgLoaded,
    loadFailed,
    ratio,
    held,
    placeholder,
    retryLoad,
    onImgLoad,
    onImgError,
    onVideoError,
    // A picture codec the browser lacks: it "plays" without a picture.
    onVideoMeta: (e: SyntheticEvent<HTMLVideoElement>) => {
      if (!e.currentTarget.videoWidth && hasPlayer) setBrowserGaveUp(true)
    },
    onPlayerFail: failVideo,
    videoFailure,
    onHeldError: () => setShown(null) // its blob URL was revoked
  }
}
