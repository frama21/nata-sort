import type { RefObject } from "react"

import type { VideoPlayerState } from "@/core/ports"

export interface VideoPlayerProps {
  file: File
  /** Marks are laid over the lower edge: the controls stand above them. */
  raised: boolean
  /** Neither the browser nor the engine can play the file. */
  onFail: (failure: Pick<VideoPlayerState, "reason" | "codec">) => void
}

export interface VideoControls {
  canvasRef: RefObject<HTMLCanvasElement | null>
  state: VideoPlayerState
  volume: number
  muted: boolean
  toggle: () => void
  seek: (seconds: number) => void
  /** Pauses and goes one picture back or forward. */
  step: (direction: -1 | 1) => void
  changeVolume: (volume: number) => void
  toggleMute: () => void
}
