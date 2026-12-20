import { folderPaint } from "@/shared/lib/paint"
import { cn } from "@/shared/lib/utils"
import type { FolderChipProps } from "../types"

/** The sort status chip of a thumbnail: the folder's colour with its name inside. */
export const FolderChip = ({ folderMeta }: FolderChipProps) => {
  const paint = folderPaint(folderMeta.color)
  return (
    <span
      className={cn(
        "absolute bottom-1.5 left-1.5 z-10 inline-flex h-5 w-fit min-w-5 max-w-[calc(100%-0.75rem)] items-center rounded-md px-1.5 text-xs font-medium text-on-folder",
        paint.className
      )}
      style={paint.style}
      title={folderMeta.name}
    >
      {/* The name shows wherever it has room (grid and desktop filmstrip); a 48 px phone item keeps the colour. */}
      <span className="hidden truncate @min-[64px]/thumb:inline">{folderMeta.name}</span>
    </span>
  )
}
