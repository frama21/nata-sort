import { folderPaint } from "@/shared/lib/paint"
import { cn } from "@/shared/lib/utils"

/**
 * A folder's colour as a small square swatch with rounded corners (design-system PanelSection, "Folder
 * sortir NATA"). `color` is a class from `FOLDER_COLORS` (`bg-folder-N`) or a custom canonical hex.
 */
export const FolderDot = ({ color, className }: { color: string; className?: string }) => {
  const paint = folderPaint(color)
  return (
    <span
      aria-hidden
      className={cn("aspect-square size-2 shrink-0 rounded-[2px]", paint.className, className)}
      style={paint.style}
    />
  )
}
