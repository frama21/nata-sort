// Public API of the media feature: format detection, metadata extraction, and
// RAW preview decoding. Everything else in this folder is private.
export { getFileFormatInfo, isSupportedImage } from "@/core/media"
export type { FileFormatConfig } from "@/core/media"
export {
  extractMetadata,
  formatBitrate,
  formatDate,
  formatDay,
  formatDuration,
  formatFileSize,
  formatTimestamp,
  parseCaptureDate
} from "./services/metadata.service"
export { decodeRawImage, decodeRawThumbnail } from "./services/raw-decoder.service"
export type { PhotoMetadata } from "@/core/media"
