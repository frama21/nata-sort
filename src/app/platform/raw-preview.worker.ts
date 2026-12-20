// Runs in a dedicated worker: decodes a RAW file's embedded preview off the main thread (the read, the scaled decode and
// the encode block it for hundreds of ms on a phone). One request at a time; the pool in raw-preview-pool.ts owns it.
import { scaledPreviewBlob } from "./raw-embedded"

export interface PreviewRequest {
  file: File
  maxDim: number
}

self.onmessage = async ({ data }: MessageEvent<PreviewRequest>) => {
  postMessage(await scaledPreviewBlob(data.file, data.maxDim))
}
