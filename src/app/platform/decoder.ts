// The browser's RAW decoder (libraw-wasm in a worker, a canvas), handed to the engine as its `DecoderPort`.
import type { DecoderPort } from "@/core/ports"
import { decodeRawImage, decodeRawThumbnail, getRawDimensions } from "./raw-decoder"

export const browserDecoder: DecoderPort = {
  rawDimensions: getRawDimensions,
  decodeRaw: decodeRawImage,
  rawThumbnail: decodeRawThumbnail
}
