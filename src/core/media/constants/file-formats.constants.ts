import type { FileFormatConfig } from "../types/index.ts"
import { RAW_FORMATS } from "./raw-formats.constants.ts"
import { VIDEO_FORMATS } from "./video-formats.constants.ts"

const PHOTO_FORMATS: Record<string, FileFormatConfig> = {
  // non raw format
  jpeg: {
    extensions: [".jpg", ".jpeg", ".jpe", ".jfif"],
    mimeTypes: ["image/jpeg"],
    label: "JPEG",
    category: "standard",
    previewable: true
  },
  png: {
    extensions: [".png"],
    mimeTypes: ["image/png"],
    label: "PNG",
    category: "standard",
    previewable: true
  },
  gif: {
    extensions: [".gif"],
    mimeTypes: ["image/gif"],
    label: "GIF",
    category: "standard",
    previewable: true
  },
  webp: {
    extensions: [".webp"],
    mimeTypes: ["image/webp"],
    label: "WebP",
    category: "standard",
    previewable: true
  },
  avif: {
    extensions: [".avif"],
    mimeTypes: ["image/avif"],
    label: "AVIF",
    category: "standard",
    previewable: true
  },
  jxl: {
    // Chrome and Edge show JPEG XL by themselves since version 155; a browser that cannot gets NATA's decoder
    // (decodeJxlInPlatform).
    extensions: [".jxl"],
    mimeTypes: ["image/jxl"],
    label: "JPEG XL",
    category: "standard",
    previewable: true
  },
  bmp: {
    extensions: [".bmp", ".dib"],
    mimeTypes: ["image/bmp"],
    label: "BMP",
    category: "standard",
    previewable: true
  },
  tiff: {
    extensions: [".tiff", ".tif"],
    mimeTypes: ["image/tiff"],
    label: "TIFF",
    category: "standard",
    previewable: false, // only Safari shows TIFF in an <img>
    decoder: "tiff"
  },
  jpeg2000: {
    extensions: [".jp2", ".j2k", ".j2c"],
    mimeTypes: ["image/jp2"],
    label: "JPEG 2000",
    category: "standard",
    previewable: false,
    decoder: "jp2"
  },

  ...RAW_FORMATS,

  // file asset image
  svg: {
    extensions: [".svg"],
    mimeTypes: ["image/svg+xml"],
    label: "SVG",
    category: "vector",
    previewable: true
  },
  ico: {
    extensions: [".ico"],
    mimeTypes: ["image/x-icon"],
    label: "ICO",
    category: "other",
    previewable: true
  },
  heic: {
    // Chrome/Edge/Firefox cannot decode HEIC/HEIF in an <img>; the platform decoder makes the preview.
    extensions: [".heic", ".heif", ".hif"],
    mimeTypes: ["image/heic"],
    label: "HEIC/HEIF",
    category: "other",
    previewable: false,
    decoder: "heic"
  },

  ...VIDEO_FORMATS
}

// Derived lookups, used by the format helpers.
export const ALL_EXTENSIONS: string[] = Object.values(PHOTO_FORMATS).flatMap(f => f.extensions)
export const PREVIEWABLE_EXTENSIONS: string[] = Object.values(PHOTO_FORMATS)
  .filter(f => f.previewable)
  .flatMap(f => f.extensions)

export const EXTENSION_TO_FORMAT: Record<string, FileFormatConfig> = Object.fromEntries(
  Object.values(PHOTO_FORMATS).flatMap(format =>
    format.extensions.map((ext): [string, FileFormatConfig] => [ext.toLowerCase(), format])
  )
)
