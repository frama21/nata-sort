/** nata-jxl: jxl-rs behind a C ABI, built by scripts/engines/jxl/build.sh. */
export interface JxlColorEncoding {
  name: "srgb" | "display-p3" | "rec2020" | "linear" | "grey" | "other"
  primaries: "custom" | "srgb" | "bt2100" | "p3" | null
  whitePoint: "custom" | "d65" | "e" | "dci" | null
  transfer: "gamma" | "bt709" | "linear" | "srgb" | "pq" | "dci" | "hlg" | null
  /** Encoding exponent, only for transfer "gamma". */
  gamma: number | null
}

export interface JxlInfo {
  /** Stored size, before `orientation` is applied. */
  width: number
  height: number
  bitsPerSample: number
  floatSamples: boolean
  channels: 1 | 3
  hasAlpha: boolean
  alphaPremultiplied: boolean
  /** EXIF numbering, 1 to 8, from the codestream header. */
  orientation: number
  /** XYB coded (lossy): samples are reconstructed, not the originals. */
  isXyb: boolean
  animated: boolean
  /** The embedded profile; generated when the file only carries `colorEncoding`. */
  iccProfile: Uint8Array | null
  /** null when the file embeds an ICC profile. */
  colorEncoding: JxlColorEncoding | null
}

export interface JxlDecodeOptions {
  /**
   * u16: integer files keep their native range [0, 2^bitsPerSample - 1], so lossless samples are the originals;
   * float files are scaled to [0, 65535] and clamped. f16: half-float bit patterns in a Uint16Array, nominal [0, 1].
   * u8: scaled to [0, 255]. f32: nominal [0, 1].
   */
  format: "u8" | "u16" | "f16" | "f32"
  /** 1 only for grey files. 3 drops alpha; 4 adds opaque alpha when there is none and repeats grey. */
  channels: 1 | 3 | 4
  applyOrientation: boolean
  maxPixels: number
}

export interface JxlImage {
  data: Uint8Array | Uint16Array | Float32Array
  width: number
  height: number
  channels: 1 | 3 | 4
  bitsPerSample: number
  floatSamples: boolean
  /**
   * The space of `data`. It differs from `info().iccProfile` only for XYB files with an ICC profile, which come out as
   * sRGB (linear sRGB for f16 and f32).
   */
  iccProfile: Uint8Array | null
  colorEncoding: JxlColorEncoding | null
}

export interface NataJxl {
  /** True after `dispose` or a crash; create a new instance. */
  readonly dead: boolean
  /** Reads the headers only. Throws on invalid or truncated input, or more than `maxPixels`. */
  info(bytes: Uint8Array, maxPixels: number): JxlInfo
  /** First visible frame of a bare codestream or a container. */
  decode(bytes: Uint8Array, options: JxlDecodeOptions): JxlImage
  dispose(): void
}

declare function createNataJxl(options?: { wasmBinary?: ArrayBuffer | Uint8Array }): Promise<NataJxl>
export default createNataJxl
