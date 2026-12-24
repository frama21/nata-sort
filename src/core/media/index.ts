// Door of the media engine: which files NATA can show and what it knows about one.
export {
  codecName,
  getFileFormatInfo,
  isPreviewable,
  isSupportedImage,
  needsDecoder,
  needsThumbnail,
  needsVideoEngine,
  parseCaptureDate,
  decodeJxlInPlatform
} from "./helpers/index.ts"
export { extractMetadata } from "./services/index.ts"
export type { FileFormatConfig, PhotoMetadata } from "./types/index.ts"
