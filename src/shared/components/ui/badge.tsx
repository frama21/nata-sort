import * as React from "react"

import { cn } from "@/shared/lib/utils"

// A small status label (design-system/components/Badge). The status is always a word; the dot only
// supports it. Two tones: `neutral` (surface-3) and `accent` (a soft tint of the app colour).

type BadgeTone = "neutral" | "accent"
type BadgeDot = "success" | "warning" | "danger"

const DOT: Record<BadgeDot, string> = {
  success: "before:bg-success",
  warning: "before:bg-warning",
  danger: "before:bg-destructive"
}

/**
 * The badge.
 * @param props The span attributes plus `tone` and `dot`.
 * @param props.tone `neutral` (default) or `accent`.
 * @param props.dot A status dot to the left of the word.
 * @param props.folder A sort folder's colour class: filled with it (design-system Badge `folder`).
 * @param props.className Extra classes.
 * @returns The badge.
 */
function Badge({
  tone = "neutral",
  dot,
  folder,
  className,
  ...props
}: React.ComponentProps<"span"> & {
  tone?: BadgeTone
  dot?: BadgeDot
  /** A sort folder's colour class (`bg-folder-N`): the badge is filled with it, the text in on-folder. */
  folder?: string
}) {
  return (
    <span
      data-slot="badge"
      data-tone={tone}
      className={cn(
        "inline-flex h-5 w-fit shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap text-foreground",
        folder ? cn(folder, "text-on-folder") : tone === "accent" ? "bg-accent-soft" : "bg-surface-hover",
        dot && cn("before:size-1.5 before:rounded-full before:content-['']", DOT[dot]),
        className
      )}
      {...props}
    />
  )
}

export { Badge }
