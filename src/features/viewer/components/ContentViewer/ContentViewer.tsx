import { useRef } from "react"
import { useTranslation } from "react-i18next"
import { ChevronLeft, ChevronRight, AlertCircle, FileImage, RefreshCw } from "lucide-react"

import { EmptyState } from "@/shared/components/ui/empty-state"
import { Spinner } from "@/shared/components/ui/spinner"
import { Button } from "@/shared/components/ui/button"
import { useZoomPan } from "../../hooks"
import { LIFT } from "./constants"
import { NoPhoto, PhotoOverlay, ViewerHead, ZoomStage } from "./components"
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
  useZoomSync({ isZoomed: zoom.isZoomed, isRaw: load.isRaw, photo, onZoomedChange, onRequestFullRaw })
  useViewerKeys({ currentIndex, onNavigate, onAssign, onJumpUnsorted, onUndo })

  // With marks laid over the photo's lower edge the fitted photo is lifted (see LIFT); zoomed, the marks are away.
  const lift = overlay && !zoom.isZoomed ? LIFT : undefined

  if (!photo) return <NoPhoto />

  const { hasPreview, isRaw, isVideo, rawPending, held, placeholder } = load

  return (
    <section className="flex min-h-0 flex-1 animate-fade-in flex-col gap-2 select-none">
      <ViewerHead photo={photo} currentFolder={currentFolder} />

      {/* Image */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center bg-canvas">
        {hasPreview && load.loadFailed ? (
          <EmptyState
            role="alert"
            className="h-full"
            icon={<AlertCircle />}
            title={t("viewer.loadFailed")}
            action={
              !isRaw && (
                <Button onClick={load.retryLoad}>
                  <RefreshCw />
                  {t("common.retry")}
                </Button>
              )
            }
          >
            {t("viewer.loadFailedHint")}
          </EmptyState>
        ) : hasPreview && isVideo ? (
          <video
            key={photo.key}
            src={load.displayUrl!}
            className="max-h-full w-full object-contain"
            controls
            onError={load.onVideoError}
          />
        ) : hasPreview || ((held || placeholder) && rawPending) ? (
          <ZoomStage photo={photo} load={load} zoom={zoom} loupe={loupe} imgRef={imgRef} lift={lift} />
        ) : rawPending ? (
          <div className="skeleton relative flex h-full w-full items-center justify-center rounded-none">
            <div className="flex flex-col items-center gap-3 text-center">
              <Spinner className="size-6 text-muted-foreground" />
              <div>
                <p className="text-sm font-semibold">{t("viewer.decodingRaw")}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{t("viewer.decodingRawHint")}</p>
              </div>
            </div>
          </div>
        ) : (
          <EmptyState
            className="h-full"
            icon={<FileImage />}
            title={photo.format.label}
            action={
              isRaw && (
                <Button onClick={() => onRetryRaw(photo.key)}>
                  <RefreshCw />
                  {t("common.retry")}
                </Button>
              )
            }
          >
            {t("viewer.previewUnavailable")}
          </EmptyState>
        )}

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
