import { useState } from "react"

import { cn } from "@/shared/lib/utils"
import type { ThumbImageProps } from "../types"

/** The image, with a skeleton until it paints and the format placeholder if it cannot be decoded. */
export const ThumbImage = ({ src, fallback }: ThumbImageProps) => {
  const [state, setState] = useState<"loading" | "loaded" | "error">("loading")
  if (state === "error") return <>{fallback}</>
  return (
    <>
      {/* No shimmer (`after:hidden`): a strip or grid of animated layers over big photos that are still loading slowed
          the viewer's own decodes (stepping back through 24 MP photos: 100 -> 175 ms median on desktop). */}
      {state === "loading" && (
        <span aria-hidden="true" className="skeleton absolute! inset-0 rounded-none after:hidden" />
      )}
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        onLoad={() => setState("loaded")}
        onError={() => setState("error")}
        className={cn(
          "h-full w-full object-cover transition-opacity duration-(--dur-fast)",
          state === "loaded" ? "opacity-100" : "opacity-0"
        )}
      />
    </>
  )
}
