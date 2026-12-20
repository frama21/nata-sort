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
 * The format record of a file (by its extension).
 * @param filename File name, with or without a path.
 * @returns The format, or `null` for an unsupported file.
 */
export const getFileFormatInfo = (filename: string): FileFormatConfig | null =>
  EXTENSION_TO_FORMAT[getExtension(filename)] ?? null
