import { useEffect, useRef, useState } from "react"

import { coreConfig, type VideoPlayerPort } from "@/core/ports"
import { LOADING_STATE, PLAYER_START_DELAY_MS } from "../constants"
import type { VideoControls, VideoPlayerProps } from "../types"

/**
 * The platform's player for one file, from mount to unmount.
 * @param file The video file.
 * @param onFail Told when the file cannot be played.
 * @returns The canvas to draw on, the state and the controls.
 */
export const useVideoPlayer = (file: File, onFail: VideoPlayerProps["onFail"]): VideoControls => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const player = useRef<VideoPlayerPort | null>(null)
  const fail = useRef(onFail)
  const [state, setState] = useState(LOADING_STATE)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    fail.current = onFail
  })

  useEffect(() => {
    const timer = setTimeout(() => {
      player.current =
        coreConfig().decoder?.openVideo?.(file, canvasRef.current!, next => {
          setState(next)
          if (next.status === "failed") fail.current({ reason: next.reason, codec: next.codec })
        }) ?? null
    }, PLAYER_START_DELAY_MS)
    return () => {
      clearTimeout(timer)
      player.current?.close()
      player.current = null
    }
  }, [file])

  const loudness = muted ? 0 : volume
  useEffect(() => {
    player.current?.setVolume(loudness)
  }, [loudness, state.status])

  return {
    canvasRef,
    state,
    volume,
    muted,
    toggle: () => (state.playing ? player.current?.pause() : player.current?.play()),
    seek: seconds => player.current?.seek(seconds),
    step: direction => player.current?.step(direction),
    changeVolume: next => {
      setVolume(Math.min(1, Math.max(0, next)))
      setMuted(false)
    },
    toggleMute: () => setMuted(value => !value)
  }
}
