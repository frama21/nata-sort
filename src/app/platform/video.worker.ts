// Runs the video engine off the main thread. A player owns its worker and ends it; info and thumbnails share a pool.
import { createVideoHandler } from "./video-worker-handler"
import type { VideoRequest } from "./video-protocol.types"

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<VideoRequest>) => void) | null
  postMessage(message: unknown, transfer?: Transferable[]): void
}
const handle = createVideoHandler((message, transfer) => scope.postMessage(message, transfer ?? []))

scope.onmessage = ({ data }) => void handle(data)
