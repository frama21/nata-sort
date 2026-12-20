import { cn } from "@/shared/lib/utils"
import type { CaptionedProps } from "../types"

/** A small muted caption above a group of the filter menu; the group carries its own accessible name. */
export const Captioned = ({ caption, className, children }: CaptionedProps) => (
  <div className={cn("flex flex-col gap-1.5", className)}>
    <span aria-hidden className="text-xs leading-4 text-muted-foreground">
      {caption}
    </span>
    {children}
  </div>
)
