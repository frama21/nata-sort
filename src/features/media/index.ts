// Public API of the media feature: the display formatters for file size, dates, duration and bitrate, and the
// metadata type the UI shows. Format detection and metadata extraction live in the engine (`@/core/media`).
export type { PhotoMetadata } from "@/core/media"
export {
  formatBitrate,
  formatDate,
  formatDay,
  formatDuration,
  formatFileSize,
  formatTimestamp
} from "./services/metadata-format"
