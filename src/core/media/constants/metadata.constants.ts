// EXIF/metadata lives in the file header, so only read the first chunk instead
// of pulling a potentially huge (RAW/TIFF) file fully into memory.
export const MAX_HEADER_BYTES = 2 * 1024 * 1024 // 2 MB
