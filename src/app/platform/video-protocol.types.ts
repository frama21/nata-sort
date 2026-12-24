// What the main thread and the video worker say to each other.
import type { VideoFacts } from "@/core/ports"
import type { Sound } from "./engines/video/nata-video.mjs"
import type { PictureShape } from "./video-frame"

export type VideoRequest =
  | { op: "info"; file: File }
  | { op: "thumbnail"; file: File }
  | { op: "open"; file: File }
  /** Asks for up to `frames` pictures and the sound up to `audioUntil`. One is outstanding at a time. */
  | { op: "pull"; gen: number; seek?: number; frames: number; audioUntil: number; time: number }

export type InfoAnswer = { facts: VideoFacts | null }
export type ThumbnailAnswer = { blob: Blob | null }

/** A decoded picture with its time in seconds. */
export interface TimedFrame {
  pts: number
  frame: VideoFrame
}

export type PlayerAnswer =
  | {
      type: "open"
      duration: number
      shape: PictureShape | null
      hasSound: boolean
      fps: number
      /** The codec of a sound this device cannot decode: the picture plays without it. */
      soundUnsupported?: string
    }
  | {
      type: "chunk"
      gen: number
      frames: TimedFrame[]
      sounds: Sound[]
      end: boolean
      blend: boolean
      soundUnsupported?: string
    }
  /** `codec` names what nothing here can decode; without it the file is damaged. */
  | { type: "failed"; codec?: string }
