// Runs in a dedicated worker: expands a DNG that LibRaw cannot decode (see dng-expand.ts), so the main thread stays
// free. One file at a time; the pool in raw-decoder.ts owns it.
import { expandDng } from "./dng-expand"

self.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    const expanded = await expandDng(await data.arrayBuffer())
    postMessage(expanded, { transfer: [expanded] })
  } catch {
    postMessage(null) // damaged or unsupported
  }
}
