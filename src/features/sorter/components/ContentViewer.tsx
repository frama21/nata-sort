import { useEffect, useCallback, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronLeft, ChevronRight, AlertCircle, FileImage, RefreshCw } from "lucide-react"

import { CanvasToolbar } from "@/shared/components/ui/canvas-toolbar"
import { EmptyState } from "@/shared/components/ui/empty-state"
import { Spinner } from "@/shared/components/ui/spinner"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { useZoomPan } from "../hooks/useZoomPan"
import { isInsideModal } from "@/shared/lib/modal"
import { catalogAction } from "@/shared/lib/catalog-marks"
import { cn } from "@/shared/lib/utils"
import { photoUrl } from "@/shared/lib/photo-url"
import { type PhotoFile } from "@/core/project"
import { isReservedShortcutKey } from "@/core/folders"
import { LOUPE_SIZE, LOUPE_ZOOM } from "../constants/sorter.constants"

/** About how tall the marks laid over the photo are (two rows of icons and their padding), in px. */
const OVERLAY_HEIGHT = 96
/**
 * Moves a fitted photo up so it sits in the middle of the space above the overlay when there is slack for that, and as
 * high as it goes when there is not (a portrait photo then runs under the overlay). `--ratio` is the photo's
 * width / height; the container is a size container, so `cqh`/`cqw` are its own height and width.
 */
const LIFT = `0 calc(min(${OVERLAY_HEIGHT}px / 2, (100cqh - min(100cqh, 100cqw / var(--ratio))) / 2) * -1)`

/** How many warm-up decodes may run at once. */
const WARM_PARALLEL = 2
/** How many warmed URLs are remembered: a photo that stays in the window is decoded once, not on every step. */
const WARMED_KEPT = 12

interface ContentViewerProps {
  photo: PhotoFile | null
  currentIndex: number
  totalPhotos: number
  currentFolder: { name: string; color: string } | null
  rawPreviewUrl: string | null
  /** True when this RAW's preview could not be decoded (so "pending" and "failed" can be told apart). */
  rawFailed: boolean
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
  overlay?: React.ReactNode
  /** Called when the photo is zoomed past the fitted size, or back to it (the editor hides its strip meanwhile). */
  onZoomedChange?: (zoomed: boolean) => void
}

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

  // Decode the photos around this one while the user looks at it, so stepping to them shows no spinner. They are
  // decoded in order, two at a time; when the window moves, the ones that have not started are dropped.
  const warmKey = warmUrls.join("\n") // a stable dependency: EditorView builds a new array on every render
  // Shared by every run of the effect: a decode that started for an older window still counts against the limit.
  const warm = useRef({ inFlight: 0, pump: () => {}, done: new Set<string>() })
  useEffect(() => {
    const state = warm.current
    // What was warmed recently is not decoded again (every step shifts the window by one photo, so only its far
    // edge is new); an old entry that fell out of the memory is simply decoded again when it comes back.
    const urls = (warmKey ? warmKey.split("\n") : []).filter(url => !(warmOnce && state.done.has(url))) // blob URLs hold no newline
    let cancelled = false
    let next = 0
    const pump = () => {
      while (!cancelled && state.inFlight < WARM_PARALLEL && next < urls.length) {
        const url = urls[next++]
        const img = new Image()
        img.src = url
        state.inFlight++
        state.done.add(url)
        if (state.done.size > WARMED_KEPT) state.done.delete(state.done.values().next().value as string)
        img
          .decode()
          .catch(() => state.done.delete(url)) // a failed warm-up is not an error: the viewer retries on display
          .finally(() => {
            state.inFlight--
            state.pump() // the newest window's pump, which may not be this run's
          })
      }
    }
    state.pump = pump
    pump()
    return () => {
      cancelled = true
    }
  }, [warmKey, warmOnce])
  const [imgLoaded, setImgLoaded] = useState(false)
  const [imgRetries, setImgRetries] = useState(0)
  // Set once the automatic retries are used up (or a video cannot play); shows the error with a manual retry.
  const [loadFailed, setLoadFailed] = useState(false)
  // The last photo that finished showing. It stays on screen, under a loading chip, while the next one
  // loads or decodes, and the new photo replaces it at once (no blank or skeleton flash between photos).
  const [shown, setShown] = useState<{ key: string; url: string } | null>(null)
  const [trackedKey, setTrackedKey] = useState(photo?.key)
  const imgRef = useRef<HTMLImageElement | null>(null)
  // Width / height of the photo in view, for lifting it above the overlay (see LIFT).
  const [ratio, setRatio] = useState(1.5)
  const [loupe, setLoupe] = useState<{
    x: number
    y: number
    w: number
    h: number
    cx: number
    cy: number
  } | null>(null)

  // Reset load/retry state when the displayed photo changes (render-phase reset
  // per React's "adjusting state when a prop changes" pattern).
  if (photo?.key !== trackedKey) {
    setTrackedKey(photo?.key)
    setImgLoaded(false)
    setImgRetries(0)
    setLoadFailed(false)
    setLoupe(null)
    if (photo?.format.category === "video") setShown(null) // nothing to hold under a video
  }

  const isRaw = photo?.format.category === "raw"
  const photoSrc = photo ? photoUrl(photo) : null
  const hasPreview = Boolean(photoSrc) || rawPreviewUrl !== null
  const displayUrl = photoSrc || rawPreviewUrl
  const isVideo = photo?.format.category === "video"
  // A RAW with no preview yet that has not failed is still being decoded.
  const rawPending = isRaw && !hasPreview && !rawFailed
  const held = !isVideo && shown && shown.key !== photo?.key ? shown : null
  const placeholder = imgLoaded ? null : placeholderUrl

  const retryLoad = () => {
    if (!photo) return
    setLoadFailed(false)
    setImgLoaded(false)
    setImgRetries(0)
    onPreviewError(photo.key) // fresh object URL forces a re-decode
  }

  const {
    bindContainer,
    transform,
    transition,
    touchAction,
    scale,
    isZoomed,
    reset: resetZoom,
    zoomIn,
    zoomOut,
    handlers: zoomHandlers
  } = useZoomPan({
    resetKey: photo?.key,
    onSwipeLeft: () => onNavigate("next"),
    onSwipeRight: () => onNavigate("prev")
  })

  // With marks laid over the photo's lower edge the fitted photo is lifted (see LIFT); zoomed, the marks are away.
  const lift = overlay && !isZoomed ? LIFT : undefined

  useEffect(() => {
    onZoomedChange?.(isZoomed)
    return () => onZoomedChange?.(false)
  }, [isZoomed, onZoomedChange])

  // Past 1x the embedded preview runs out of pixels: ask once per RAW for the full decode.
  const fullAsked = useRef<string | null>(null)
  useEffect(() => {
    if (!isZoomed || !isRaw || !photo || fullAsked.current === photo.key) return
    fullAsked.current = photo.key
    onRequestFullRaw?.(photo.key)
  }, [isZoomed, isRaw, photo, onRequestFullRaw])

  // Desktop hover loupe: track the cursor position over the image.
  const updateLoupe = (e: React.MouseEvent<HTMLImageElement>) => {
    const img = imgRef.current
    if (!img) return
    const rect = img.getBoundingClientRect()
    // The element is `object-contain`: the photo is drawn centred inside its box with empty bands on two
    // sides, so measure the drawn photo, not the box (else the loupe stretches it and shows the wrong spot).
    const scale = img.naturalWidth ? Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight) : 1
    const w = img.naturalWidth ? img.naturalWidth * scale : rect.width
    const h = img.naturalHeight ? img.naturalHeight * scale : rect.height
    const x = e.clientX - (rect.left + (rect.width - w) / 2)
    const y = e.clientY - (rect.top + (rect.height - h) / 2)
    // Over an empty band there is nothing to magnify.
    if (x < 0 || y < 0 || x > w || y > h) return setLoupe(null)
    setLoupe({ x, y, w, h, cx: e.clientX, cy: e.clientY })
  }
  const hideLoupe = () => setLoupe(null)

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Leave keys alone that a focused widget already handled (e.g. arrow keys
      // in a tab list) or that belong to an open modal dialog.
      if (e.defaultPrevented) return
      // Don't hijack keystrokes while the user is typing in a form field.
      const target = e.target as HTMLElement | null
      if (isInsideModal(target)) return
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return
      }

      // Ignore single-key shortcuts when a non-shift modifier is held so OS/
      // browser chords (Cmd+X, Ctrl+1, …) don't trigger file operations. The
      // Ctrl/Cmd+Z undo is handled explicitly below.
      if ((e.ctrlKey || e.metaKey || e.altKey) && e.key !== "z" && e.key !== "Z") return

      if (e.key === "ArrowRight") onNavigate("next")
      if (e.key === "ArrowLeft") onNavigate("prev")
      // Any non-reserved key (no modifier — combos returned above) may be a
      // customizable folder shortcut; the parent resolves it to a folder and
      // ignores keys not bound to one. Reserved keys (Space, U, arrows, Esc…) are
      // fixed actions, so they're excluded.
      // Catalog keys (Shift + digit, P, X) are handled by the editor, never a folder.
      if (!isReservedShortcutKey(e.key) && !catalogAction(e)) {
        onAssign(currentIndex, e.key.toLowerCase())
      }
      if (e.key === " ") {
        e.preventDefault()
        onNavigate("next")
      }
      if (e.key === "u" || e.key === "U") onJumpUnsorted()
      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) {
        e.preventDefault()
        onUndo()
      }
    },
    [currentIndex, onNavigate, onAssign, onJumpUnsorted, onUndo]
  )

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])

  if (!photo) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-canvas">
        <div className="text-center">
          <AlertCircle className="mx-auto mb-3 size-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{t("viewer.noPhoto")}</p>
        </div>
      </div>
    )
  }

  return (
    <section className="flex min-h-0 flex-1 animate-fade-in flex-col gap-2 select-none">
      {/* The head sits outside the canvas (design-system AppShell, "Kolom kanvas"): the file name, and its
          sort status and format as badges on the right. */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-3">
        <span className="min-w-0 flex-1 truncate text-sm font-medium" title={photo.name}>
          {photo.name}
        </span>
        <div className="flex shrink-0 items-center gap-2">
          {currentFolder ? (
            <Badge key={currentFolder.name} folder={currentFolder.color} className="max-w-40">
              <span className="truncate">{currentFolder.name}</span>
            </Badge>
          ) : (
            <Badge>{t("viewer.notSorted")}</Badge>
          )}
          <Badge>{photo.format.label}</Badge>
        </div>
      </div>

      {/* Image */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center bg-canvas">
        {hasPreview && loadFailed ? (
          <EmptyState
            role="alert"
            className="h-full"
            icon={<AlertCircle />}
            title={t("viewer.loadFailed")}
            action={
              !isRaw && (
                <Button onClick={retryLoad}>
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
            src={displayUrl!}
            className="max-h-full w-full object-contain"
            controls
            onError={() => setLoadFailed(true)}
          />
        ) : hasPreview || ((held || placeholder) && rawPending) ? (
          <div
            ref={bindContainer}
            className={cn(
              "relative flex h-full min-h-0 w-full items-center justify-center overflow-hidden [container-type:size]",
              isZoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"
            )}
            style={{ touchAction: touchAction, "--ratio": ratio } as React.CSSProperties}
            {...zoomHandlers}
          >
            {/* Previous photo, kept visible until this one is ready and has faded in over it. */}
            {held && (
              <img
                src={held.url}
                alt=""
                aria-hidden
                draggable={false}
                className="absolute inset-0 m-auto max-h-full w-full object-contain"
                style={{ translate: lift }}
                onError={() => setShown(null)} // its blob URL was revoked
              />
            )}
            {/* A far jump: the photo's small thumbnail, blurred, until the real one is decoded. */}
            {placeholder && (
              <img
                src={placeholder}
                alt=""
                aria-hidden
                draggable={false}
                className="absolute inset-0 m-auto max-h-full w-full object-contain blur-md"
                style={{ translate: lift }}
              />
            )}
            {/* First photo: nothing to hold, so a skeleton marks the space instead. */}
            {!held && !placeholder && !imgLoaded && (
              <div className="skeleton absolute! inset-0 rounded-none flex items-center justify-center">
                <Spinner className="size-8 opacity-70" />
              </div>
            )}
            {/* Delayed, so a photo that is ready within a beat never flashes it. */}
            {(held || placeholder) && !imgLoaded && (
              <div
                role="status"
                className="absolute top-3 left-1/2 z-(--z-sticky) flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-surface-raised px-3 py-1.5 text-xs shadow-e1 [animation-delay:150ms] animate-fade-in"
              >
                <Spinner className="size-3.5" />
                {rawPending ? t("viewer.decodingRaw") : t("common.loading")}
              </div>
            )}
            {hasPreview && (
              <img
                ref={imgRef}
                key={photo.key}
                src={displayUrl!}
                alt={photo.name || t("viewer.photoPreviewAlt")}
                className={cn(
                  "max-h-full w-full object-contain will-change-transform",
                  // Hidden until decoded, then it replaces the held photo at once: navigating is a
                  // keyboard action (100+ a day), so no fade.
                  !imgLoaded && "opacity-0"
                )}
                style={{ transform, transition, translate: lift }}
                draggable={false}
                decoding="async"
                onMouseMove={updateLoupe}
                onMouseLeave={hideLoupe}
                onLoad={e => {
                  // `load` can fire before the bitmap is decoded; show the photo only once it can paint,
                  // or it would appear blank first. Once shown it is the one held under the next photo.
                  const img = e.currentTarget
                  if (img.naturalWidth > 0 && img.naturalHeight > 0) setRatio(img.naturalWidth / img.naturalHeight)
                  void img
                    .decode()
                    .catch(() => {})
                    .finally(() => {
                      if (!img.isConnected) return
                      setImgLoaded(true)
                      if (displayUrl) setShown({ key: photo.key, url: displayUrl })
                    })
                }}
                onError={() => {
                  // Some large images fail the first decode; recreate the
                  // object URL and retry instead of needing a manual reload.
                  if (!isRaw && imgRetries < 2) {
                    setImgRetries(r => r + 1)
                    onPreviewError(photo.key)
                  } else {
                    setShown(null)
                    setLoadFailed(true)
                  }
                }}
              />
            )}

            {/* Desktop hover loupe (magnifier). Hidden on touch + while transform-zoomed. */}
            {loupe && displayUrl && !isZoomed && (
              <div
                aria-hidden="true"
                className="pointer-events-none fixed z-(--z-popover) hidden overflow-hidden rounded-full border-2 border-surface-raised shadow-e2 md:block"
                style={{
                  width: LOUPE_SIZE,
                  height: LOUPE_SIZE,
                  left: loupe.cx - LOUPE_SIZE / 2,
                  top: loupe.cy - LOUPE_SIZE / 2,
                  backgroundColor: "var(--surface-2)",
                  backgroundImage: `url("${displayUrl}")`,
                  backgroundRepeat: "no-repeat",
                  backgroundSize: `${loupe.w * LOUPE_ZOOM}px ${loupe.h * LOUPE_ZOOM}px`,
                  backgroundPosition: `${-(loupe.x * LOUPE_ZOOM - LOUPE_SIZE / 2)}px ${-(loupe.y * LOUPE_ZOOM - LOUPE_SIZE / 2)}px`
                }}
              />
            )}

            {/* The view tools: one pill at the bottom right (design-system CanvasToolbar). */}
            {hasPreview && (
              <CanvasToolbar
                zoomPercent={Math.round(scale * 100)}
                zoomOutLabel={t("viewer.zoomOut")}
                zoomInLabel={t("viewer.zoomIn")}
                fitLabel={t("viewer.zoomReset")}
                canZoomOut={isZoomed}
                onZoomOut={zoomOut}
                onZoomIn={zoomIn}
                onFit={resetZoom}
                // On a phone the tools come up only while the photo is zoomed, in the place of the marks.
                className={cn(!isZoomed && "max-[719px]:hidden")}
              />
            )}
          </div>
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

        {/* Laid over the photo's lower edge, so a portrait photo fills the area; away while zoomed in. */}
        {overlay && (
          <div
            data-slot="viewer-overlay"
            aria-hidden={isZoomed || undefined}
            inert={isZoomed || undefined}
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center bg-linear-to-t from-canvas/70 to-transparent px-3 pt-8 pb-1.5 transition-opacity duration-(--dur-base)",
              isZoomed && "opacity-0"
            )}
          >
            <div className="pointer-events-auto">{overlay}</div>
          </div>
        )}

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
