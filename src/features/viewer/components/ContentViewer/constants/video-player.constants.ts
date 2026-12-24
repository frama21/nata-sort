import type { VideoPlayerState } from "@/core/ports"

export const LOADING_STATE: VideoPlayerState = { status: "loading", playing: false, time: 0, duration: 0 }
/** Seconds an arrow key moves. */
export const SEEK_STEP = 5
export const VOLUME_STEP = 0.1
/** Skipping quickly through files must not start a decoder for each. */
export const PLAYER_START_DELAY_MS = 120
