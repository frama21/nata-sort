import { ALL_EXTENSIONS, EXTENSION_TO_FORMAT, PREVIEWABLE_EXTENSIONS } from "../constants/index.ts"
import type { FileFormatConfig } from "../types/index.ts"

/**
 * Lower-cased file extension including the leading dot, e.g. ".jpg".
 * @param filename File name, with or without a path.
 * @returns The lower-cased extension, e.g. ".jpg".
 */
const getExtension = (filename: string): string => filename.toLowerCase().slice(filename.lastIndexOf("."))

/**
 * Whether NATA supports the file (by its extension).
 * @param filename File name, with or without a path.
 * @returns True for a supported image or video.
 */
export const isSupportedImage = (filename: string): boolean => ALL_EXTENSIONS.includes(getExtension(filename))

/**
 * Whether the browser can show the file as is (by its extension).
 * @param filename File name, with or without a path.
 * @returns True when the file can be previewed.
 */
export const isPreviewable = (filename: string): boolean => PREVIEWABLE_EXTENSIONS.includes(getExtension(filename))

/**
 * Whether the platform's decoder makes the preview of a format (RAW, HEIC, TIFF, JPEG 2000).
 * @param format The format record of the file.
 * @returns True when the browser cannot show the file by itself but NATA can.
 */
export const needsDecoder = (format: FileFormatConfig): boolean =>
  format.category === "raw" || format.decoder !== undefined

/**
 * Whether the platform makes a small thumbnail for a format: everything it decodes, and the frame of a video.
 * @param format The format record of the file.
 * @returns True when the thumbnail comes from the platform, not from the file itself.
 */
export const needsThumbnail = (format: FileFormatConfig): boolean =>
  needsDecoder(format) || format.category === "video"

/** The browser cannot show JPEG XL: from now on the platform's decoder makes its preview and thumbnail. */
export const decodeJxlInPlatform = (): void => {
  // The record itself changes, so photos already listed follow.
  Object.assign(EXTENSION_TO_FORMAT[".jxl"], { previewable: false, decoder: "jxl" })
}

/**
 * The format record of a file (by its extension).
 * @param filename File name, with or without a path.
 * @returns The format, or `null` for an unsupported file.
 */
export const getFileFormatInfo = (filename: string): FileFormatConfig | null =>
  EXTENSION_TO_FORMAT[getExtension(filename)] ?? null
