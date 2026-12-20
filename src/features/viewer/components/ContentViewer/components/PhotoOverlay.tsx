import { cn } from "@/shared/lib/utils"
import type { PhotoOverlayProps } from "../types"

/** Laid over the photo's lower edge, so a portrait photo fills the area; away while zoomed in. */
export const PhotoOverlay = ({ isZoomed, children }: PhotoOverlayProps) => (
  <div
    data-slot="viewer-overlay"
    aria-hidden={isZoomed || undefined}
    inert={isZoomed || undefined}
    className={cn(
      "pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center bg-linear-to-t from-canvas/70 to-transparent px-3 pt-8 pb-1.5 transition-opacity duration-(--dur-base)",
      isZoomed && "opacity-0"
    )}
  >
    <div className="pointer-events-auto">{children}</div>
  </div>
)
