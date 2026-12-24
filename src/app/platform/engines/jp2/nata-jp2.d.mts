/** nata-jp2.mjs: hayro-jpeg2000 as WASM (scripts/engines/jp2/build.sh). Calls are synchronous. */
export type Jp2ColorSpace = "srgb" | "grey" | "ycc" | "cmyk" | "unknown"

export interface Jp2Info {
  width: number
  height: number
  components: number
  /** 1..16, the same for every component. */
  bitsPerSample: number
  signed: boolean
  colorSpace: Jp2ColorSpace
  iccProfile: Uint8Array | null
  hasAlpha: boolean
  /** Resolution levels in the codestream; decode accepts reduce 0..resolutions-1. */
  resolutions: number
}

export interface Jp2Image {
  /**
   * Interleaved samples in the native range 0..2^bitsPerSample-1 (Uint8Array up to 8 bit). Signed sources are
   * shifted up by 2^(bitsPerSample-1). YCC is converted to RGB and subsampled planes are replicated.
   */
  data: Uint8Array | Uint16Array
  width: number
  height: number
  components: number
  bitsPerSample: number
  signed: boolean
  colorSpace: Jp2ColorSpace
  iccProfile: Uint8Array | null
  hasAlpha: boolean
}

export interface NataJp2Module {
  /**
   * Header only.
   * @throws Error on a file that is not a readable JPEG 2000.
   */
  info(bytes: Uint8Array): Jp2Info
  /**
   * reduce discards that many resolution levels (clamped) for a fast preview; maxPixels (default 100e6) is checked
   * against the output size before the pixels are allocated.
   * @throws Error on corrupt, truncated, unsupported or oversized input; later calls still work.
   */
  decode(bytes: Uint8Array, options?: { reduce?: number; maxPixels?: number }): Jp2Image
}

declare function createNataJp2(options?: {
  wasmBinary?: ArrayBuffer | Uint8Array
}): Promise<NataJp2Module>
export default createNataJp2
