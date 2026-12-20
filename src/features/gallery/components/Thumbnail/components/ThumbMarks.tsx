import { ThumbCatalogChips, ThumbCompactChip } from "@/shared/components/ui/catalog-marks"
import type { ThumbMarksProps } from "../types"

/**
 * The catalog marks of a thumbnail, at the top right level with the check button: dark chips, readable on any
 * photo; the compact chip when the item itself is under 120 px. Nothing when there is no mark.
 */
export const ThumbMarks = ({ marks }: ThumbMarksProps) => {
  if (!(marks.rating > 0 || marks.colorLabel || marks.flag)) return null
  return (
    <span className="absolute right-1 top-1 z-10 flex h-6 min-w-0 flex-nowrap items-center gap-1">
      <span className="hidden @min-[120px]/thumb:contents">
        <ThumbCatalogChips rating={marks.rating} label={marks.colorLabel} flag={marks.flag} />
      </span>
      <span className="contents @min-[120px]/thumb:hidden">
        <ThumbCompactChip rating={marks.rating} label={marks.colorLabel} flag={marks.flag} />
      </span>
    </span>
  )
}
