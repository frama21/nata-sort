import { cn } from "@/shared/lib/utils"

/**
 * A folder's colour as a small dot. A folder is told apart by its name and shortcut; the colour is
 * only a hint, so it never fills a button or a badge (design-system/README.md, "Warna dasar").
 * `color` is a class from `FOLDER_COLORS` (`bg-folder-N`).
 */
export const FolderDot = ({ color, className }: { color: string; className?: string }) => (
  <span aria-hidden className={cn("size-2 shrink-0 rounded-full", color, className)} />
)
