import { useTranslation } from "react-i18next"

import { CanvasToolbar } from "@/shared/components/ui/canvas-toolbar"
import { Spinner } from "@/shared/components/ui/spinner"
import { cn } from "@/shared/lib/utils"
import type { ZoomStageProps } from "../types"
import { LoupeLens } from "./LoupeLens"

/**
 * The photo on its zoomable canvas: the photo held from before and the blurred placeholder while it decodes, the
 * photo itself, the hover loupe and the view tools.
 */
export const ZoomStage = ({ photo, load, zoom, loupe, imgRef, lift }: ZoomStageProps) => {
  const { t } = useTranslation()
  const { held, placeholder, imgLoaded, rawPending, displayUrl, hasPreview, ratio } = load
  const { isZoomed } = zoom
  return (
    <div
      ref={zoom.bindContainer}
      className={cn(
        "relative flex h-full min-h-0 w-full items-center justify-center overflow-hidden [container-type:size]",
        isZoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"
      )}
      style={{ touchAction: zoom.touchAction, "--ratio": ratio } as React.CSSProperties}
      {...zoom.handlers}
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
          onError={load.onHeldError}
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
        <output className="absolute top-3 left-1/2 z-(--z-sticky) flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-surface-raised px-3 py-1.5 text-xs shadow-e1 [animation-delay:150ms] animate-fade-in">
          <Spinner className="size-3.5" />
          {rawPending
            ? t(photo.format.category === "raw" ? "viewer.decodingRaw" : "viewer.decodingPreview")
            : t("common.loading")}
        </output>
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
          style={{ transform: zoom.transform, transition: zoom.transition, translate: lift }}
          draggable={false}
          decoding="async"
          onMouseMove={loupe.updateLoupe}
          onMouseLeave={loupe.hideLoupe}
          onLoad={load.onImgLoad}
          onError={load.onImgError}
        />
      )}

      {/* Desktop hover loupe (magnifier). Hidden on touch + while transform-zoomed. */}
      {loupe.loupe && displayUrl && !isZoomed && <LoupeLens loupe={loupe.loupe} url={displayUrl} />}

      {/* The view tools: one pill at the bottom right (design-system CanvasToolbar). */}
      {hasPreview && (
        <CanvasToolbar
          zoomPercent={Math.round(zoom.scale * 100)}
          zoomOutLabel={t("viewer.zoomOut")}
          zoomInLabel={t("viewer.zoomIn")}
          fitLabel={t("viewer.zoomReset")}
          canZoomOut={isZoomed}
          onZoomOut={zoom.zoomOut}
          onZoomIn={zoom.zoomIn}
          onFit={zoom.reset}
          // On a phone the tools come up only while the photo is zoomed, in the place of the marks.
          className={cn(!isZoomed && "max-[719px]:hidden")}
        />
      )}
    </div>
  )
}
