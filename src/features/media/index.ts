// Public API of the media feature: the display formatters for file size, dates, duration and bitrate. Format
// detection, metadata extraction and date parsing live in the engine (`@/core/media`); they are re-exported here
// so the UI keeps one import path.
export { extractMetadata, getFileFormatInfo, isSupportedImage, parseCaptureDate } from "@/core/media"
export type { FileFormatConfig, PhotoMetadata } from "@/core/media"
export {
  formatBitrate,
  formatDate,
  formatDay,
  formatDuration,
  formatFileSize,
  formatTimestamp
} from "./services/metadata-format"
