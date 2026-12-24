import { useRef } from "react"
import { useTranslation } from "react-i18next"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { useZoomPan } from "../../hooks"
import { LIFT } from "./constants"
import { NoPhoto, PhotoOverlay, ViewerHead, ViewerMedia } from "./components"
import { useLoupe, usePhotoLoad, useViewerKeys, useWarmUp, useZoomSync } from "./hooks"
import type { ContentViewerProps } from "./types"

/**
 * The big photo (or video) of the editor, with its head, zoom and pan, hover loupe, previous/next buttons and the
 * keyboard handling of the single view.
 * @returns The viewer.
 */
export const ContentViewer = ({
  photo,
  currentIndex,
  totalPhotos,
  currentFolder,
  rawPreviewUrl,
  rawFailed,
  rawUnsupported = false,
  warmUrls,
  warmOnce = true,
  placeholderUrl = null,
  onNavigate,
  onAssign,
  onJumpUnsorted,
  onUndo,
  onPreviewError,
  onRetryRaw,
  onRequestFullRaw,
  overlay,
  onZoomedChange
}: ContentViewerProps) => {
  const { t } = useTranslation()
  const imgRef = useRef<HTMLImageElement | null>(null)

  useWarmUp(warmUrls, warmOnce)
  const load = usePhotoLoad({ photo, rawPreviewUrl, rawFailed, placeholderUrl, onPreviewError })
  const loupe = useLoupe(imgRef, photo?.key)
  const zoom = useZoomPan({
    resetKey: photo?.key,
    onSwipeLeft: () => onNavigate("next"),
    onSwipeRight: () => onNavigate("prev")
  })
  useZoomSync({ isZoomed: zoom.isZoomed, isDecoded: load.isDecoded, photo, onZoomedChange, onRequestFullRaw })
  useViewerKeys({ currentIndex, onNavigate, onAssign, onJumpUnsorted, onUndo })

  // With marks laid over the photo's lower edge the fitted photo is lifted (see LIFT); zoomed, the marks are away.
  const lift = overlay && !zoom.isZoomed ? LIFT : undefined

  if (!photo) return <NoPhoto />

  return (
    <section className="flex min-h-0 flex-1 animate-fade-in flex-col gap-2 select-none">
      <ViewerHead photo={photo} currentFolder={currentFolder} />

      {/* Image */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center bg-canvas">
        <ViewerMedia
          photo={photo}
          load={load}
          zoom={zoom}
          loupe={loupe}
          imgRef={imgRef}
          lift={lift}
          onRetryRaw={onRetryRaw}
          rawUnsupported={rawUnsupported}
        />

        {overlay && <PhotoOverlay isZoomed={zoom.isZoomed}>{overlay}</PhotoOverlay>}

        {/* Previous / next: round tonal buttons at the edges, for a fine pointer only (touch swipes) */}
        <Button
          icon
          variant="tonal"
          label={t("viewer.prevPhoto")}
          kbd="←"
          className="absolute top-1/2 left-3 z-10 hidden -translate-y-1/2 [@media(hover:hover)_and_(pointer:fine)]:inline-flex"
          disabled={currentIndex === 0}
          onClick={() => onNavigate("prev")}
        >
          <ChevronLeft />
        </Button>

        <Button
          icon
          variant="tonal"
          label={t("viewer.nextPhoto")}
          kbd="→"
          className="absolute top-1/2 right-3 z-10 hidden -translate-y-1/2 [@media(hover:hover)_and_(pointer:fine)]:inline-flex"
          disabled={currentIndex === totalPhotos - 1}
          onClick={() => onNavigate("next")}
        >
          <ChevronRight />
        </Button>
      </div>
    </section>
  )
}
