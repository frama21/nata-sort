/** The Emscripten module built by scripts/engines/vc5/build.sh (gopro/gpr VC-5 + scripts/engines/vc5/). */
export interface Vc5Params {
  /** Bayer order of the DNG's CFAPattern: 0 1 1 2 = "rggb" (default), 1 2 0 1 = "gbrg". */
  cfa?: "rggb" | "gbrg"
  /** Output depth, from the DNG's WhiteLevel: 4095 = 12, 16383 = 14 (default). */
  bitsPerSample?: 12 | 14
  /** Checked against the bitstream's dimensions before anything is allocated (default 100e6). */
  maxPixels?: number
}

export interface Vc5Image {
  /** width * height Bayer samples, linear (the VC-5 log curve is already undone), black level not subtracted. */
  data: Uint16Array
  width: number
  height: number
  bitsPerSample: number
}

export interface NataVc5Module {
  HEAPU8: Uint8Array
  /**
   * Decodes one VC-5 bitstream (a DNG tile with Compression 9). Synchronous.
   * @throws Error on corrupt, truncated, unsupported or oversized input; later calls still work.
   */
  decode(bytes: Uint8Array, params?: Vc5Params): Vc5Image
}

declare function createNataVc5(options?: {
  wasmBinary?: ArrayBuffer | Uint8Array
  locateFile?: (path: string) => string
}): Promise<NataVc5Module>
export default createNataVc5
