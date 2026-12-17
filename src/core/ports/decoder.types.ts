// What only a browser can do with a RAW photo (a WebAssembly decoder in a worker, a canvas). The engine asks; the
// adapter (app/platform/raw-decoder) answers. A returned string is a URL the UI can show; the engine only passes it on.

/** Decodes RAW photos. */
export interface DecoderPort {
  /** The real pixel size of a RAW file, or null when it cannot be read. */
  rawDimensions(file: File): Promise<{ width: number; height: number } | null>
  /** A full-size preview of a RAW file, or null when none could be made. */
  decodeRaw(file: File): Promise<string | null>
  /** A small preview for the grid and filmstrip (the embedded thumbnail only), or null. */
  rawThumbnail(file: File): Promise<string | null>
}
