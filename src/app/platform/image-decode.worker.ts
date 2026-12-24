// Runs in a dedicated worker: decodes a HEIC, TIFF, JPEG 2000 or JPEG XL file and encodes it as a JPEG, so the main thread stays
// free. One request at a time; the pool in image-decoder.ts owns it. Each library is loaded when first needed.
import type { FileFormatConfig } from "@/core/media"
import type { DecodedImage } from "./decoded-image"
import { encodeJpeg } from "./jpeg-encoder"

export type ImageFormat = NonNullable<FileFormatConfig["decoder"]>

export interface ImageRequest {
  file: File
  format: ImageFormat
  /** Longest side of the JPEG; 0 asks for the size only. */
  maxDim: number
}

/**
 * The upright size of the original, and the JPEG when one was asked for; `null` for a file that does not decode,
 * `{ unsupported }` for one this device has no decoder for.
 */
export type ImageAnswer = { width: number; height: number; blob?: Blob } | { unsupported: true } | null

/** `"unsupported"`: a sound file this device has no decoder for. */
type Decoder = (file: File, maxDim: number) => Promise<DecodedImage | "unsupported" | null>

const DECODERS: Record<ImageFormat, () => Promise<Decoder>> = {
  heic: () => import("./heic-decoder").then(module => module.decodeHeic),
  tiff: () => import("./tiff-decoder").then(module => module.decodeTiff),
  jp2: () => import("./jp2-decoder").then(module => module.decodeJp2),
  jxl: () => import("./jxl-decoder").then(module => module.decodeJxl)
}

self.onmessage = async ({ data }: MessageEvent<ImageRequest>) => {
  const { file, format, maxDim } = data
  let answer: ImageAnswer = null
  try {
    const decode = await DECODERS[format]()
    const image = await decode(file, maxDim)
    if (image === "unsupported") answer = { unsupported: true }
    else if (image) {
      const { width, height } = image
      const blob = maxDim ? await encodeJpeg(image, maxDim) : undefined
      if (blob !== null) answer = { width, height, blob }
    }
  } catch {
    // damaged or unsupported: no preview
  }
  postMessage(answer)
}
