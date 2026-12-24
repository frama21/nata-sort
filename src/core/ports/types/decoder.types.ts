// What only a browser can do with a file it cannot show by itself (a WebAssembly decoder in a worker, a canvas). The
// engine asks; the adapter (app/platform/raw-decoder) answers. A returned string is a URL the UI can show; the engine
// only passes it on. "raw" in the names is the first of the formats; see `needsDecoder` and `needsThumbnail`.

/** Decodes the previews of RAW, HEIC, TIFF and JPEG 2000 files, and makes thumbnails for those and for video. */
export interface DecoderPort {
  /** The real pixel size of a RAW, HEIC, TIFF or JPEG 2000 file, or null when it cannot be read. */
  rawDimensions(file: File): Promise<{ width: number; height: number } | null>
  /**
   * A full-size preview of a RAW, HEIC, TIFF or JPEG 2000 file, or null when none could be made. By default this is
   * the quick one (for a RAW the embedded JPEG), even if small; `sharp` tells whether it is wide enough to show as
   * is. `{ full: true }` decodes the whole file when the quick preview is not sharp (slow, and the result is sharp).
   * `"unsupported"`: this device has no decoder for the picture's codec (HEVC in a HEIC file).
   */
  decodeRaw(file: File, opts?: { full?: boolean }): Promise<{ url: string; sharp: boolean } | "unsupported" | null>
  /** A small preview for the grid and filmstrip of those files or of a video (a frame of it), or null. */
  rawThumbnail(file: File): Promise<string | null>
  /** What a video's headers say, or null when it cannot be opened. */
  videoInfo?(file: File): Promise<VideoFacts | null>
  /**
   * Plays a video this browser cannot play itself. The pictures are drawn on `surface` (the platform's canvas).
   * It starts paused on the first picture; `onState` tells every change.
   */
  openVideo?(file: File, surface: object, onState: (state: VideoPlayerState) => void): VideoPlayerPort
}

/** The facts of a video as its headers give them; 0 or missing = unknown. */
export interface VideoFacts {
  /** Seconds. */
  duration: number
  /** The coded picture size. */
  width: number
  height: number
  fps: number
  /** Short codec names such as "h264" or "aac". */
  videoCodec?: string
  audioCodec?: string
  /** Bits per second. */
  bitrate: number
  /** Container tags as found. */
  tags: Record<string, string>
}

/** Where a playing video is. */
export interface VideoPlayerState {
  status: "loading" | "ready" | "failed"
  /** Why it failed: this device cannot decode `codec`, or the file is damaged. */
  reason?: "unsupported" | "damaged"
  codec?: string
  /** The codec of a sound this device cannot decode: the picture plays without it. */
  soundUnsupported?: string
  playing: boolean
  /** Seconds. */
  time: number
  /** Seconds, 0 = unknown. */
  duration: number
}

/** The controls of a video the platform plays. */
export interface VideoPlayerPort {
  /** Also starts over after the end. */
  play(): void
  pause(): void
  seek(seconds: number): void
  /** Pauses and goes one picture back or forward. */
  step(direction: -1 | 1): void
  /** Loudness 0..1. */
  setVolume(volume: number): void
  /** Stops and releases everything; no state is told afterwards. */
  close(): void
}
