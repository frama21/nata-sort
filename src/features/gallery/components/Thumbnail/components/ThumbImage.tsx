import { useState } from "react"

import { cn } from "@/shared/lib/utils"
import type { ThumbImageProps } from "../types"

/** The image, with a skeleton until it paints and the format placeholder if it cannot be decoded. */
export const ThumbImage = ({ src, fallback }: ThumbImageProps) => {
  const [state, setState] = useState<"loading" | "loaded" | "error">("loading")
  if (state === "error") return <>{fallback}</>
  return (
    <>
      {state === "loading" && <span aria-hidden="true" className="skeleton absolute! inset-0 rounded-none" />}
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
