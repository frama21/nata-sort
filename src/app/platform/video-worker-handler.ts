// What the video worker does with each message; apart from video.worker.ts so that it can be tested.
import type { OpenVideo } from "./engines/video/nata-video.mjs"
import { openVideoFile } from "./video-engine"
import { pictureShape } from "./video-frame"
import { videoFacts, videoPicture } from "./video-jobs"
import type { PlayerAnswer, VideoRequest } from "./video-protocol.types"
import { createVideoStream, type VideoStream } from "./video-stream"
import { UnsupportedCodec } from "./video-webcodecs"

type Post = (message: unknown, transfer?: Transferable[]) => void

/**
 * Makes the message handler of one worker.
 * @param post Sends a message to the main thread.
 * @returns The handler; it never rejects.
 */
export const createVideoHandler = (post: Post) => {
  let video: OpenVideo | null = null
  let stream: VideoStream | null = null
  const say = (answer: PlayerAnswer, transfer?: Transferable[]) => post(answer, transfer)

  const oneOff = async <T>(file: File, job: (open: OpenVideo) => T | Promise<T>): Promise<T | null> => {
    let open: OpenVideo | null = null
    try {
      open = await openVideoFile(file)
      return await job(open)
    } catch {
      return null
    } finally {
      open?.close()
    }
  }

  return async (request: VideoRequest): Promise<void> => {
    if (request.op === "info") return post({ facts: await oneOff(request.file, videoFacts) })
    if (request.op === "thumbnail") return post({ blob: await oneOff(request.file, videoPicture) })
    try {
      if (request.op === "open") {
        video = await openVideoFile(request.file)
        const { info } = video
        const picture = info.streams.find(s => s.index === info.video)
        if (!picture && info.audio < 0) throw new Error("nothing to play")
        stream = await createVideoStream(video)
        say({
          type: "open",
          duration: info.duration,
          shape: picture ? pictureShape(picture) : null,
          hasSound: info.audio >= 0 && !stream.soundUnsupported,
          fps: picture?.fps ?? 0,
          soundUnsupported: stream.soundUnsupported
        })
        return
      }
      if (request.seek !== undefined) stream!.seek(request.seek)
      const chunk = await stream!.pull(request.frames, request.audioUntil, request.time)
      say({ type: "chunk", gen: request.gen, ...chunk }, [
        ...chunk.frames.map(f => f.frame),
        ...new Set(chunk.sounds.flatMap(s => s.planes.map(plane => plane.buffer as ArrayBuffer)))
      ])
    } catch (error) {
      say({ type: "failed", codec: error instanceof UnsupportedCodec ? error.codec : undefined })
    }
  }
}
