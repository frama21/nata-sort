import { Film } from "lucide-react"

import { formatDuration } from "@/features/media"
import { ThumbChip } from "@/shared/components/ui/catalog-marks"

/**
 * The chip that says a thumbnail is a video, with its length when known, at the bottom right
 * (design-system/components/MediaThumbnail).
 */
export const VideoChip = ({ duration }: { duration?: number }) => (
  <ThumbChip className="ml-auto">
    <Film className="size-3.5" />
    {duration ? formatDuration(duration) : null}
  </ThumbChip>
)
