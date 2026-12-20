import { cn } from "@/shared/lib/utils"

/**
 * The suite's selection marker (design-system/components/SelectionMark): a piece cut from the app's
 * logo in the top-right corner of a selected item. NATA's piece is a square in the logo teal. Put it
 * inside a `relative` item, always together with the 2 px `accent-strong` selection line, and only for
 * items the user picked (a thumbnail), never for other states.
 * @returns The decorative corner piece.
 */
export function SelectionMark({ className }: Readonly<{ className?: string }>) {
  return (
    <span
      aria-hidden
      data-slot="selection-mark"
      className={cn(
        "pointer-events-none absolute -top-px -right-px size-(--mark-piece) rounded-xs bg-accent",
        className
      )}
    />
  )
}
