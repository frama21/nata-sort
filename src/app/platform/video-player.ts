// Plays what the video worker decodes: pictures on a canvas, sound through Web Audio, whose clock leads.
import type { VideoPlayerPort, VideoPlayerState } from "@/core/ports"
import type { Sound } from "./engines/video/nata-video.mjs"
import { drawUpright, type PictureShape } from "./video-frame"
import { spawnVideoWorker } from "./video-info"
import type { PlayerAnswer, TimedFrame, VideoRequest } from "./video-protocol.types"

/** Pictures decoded ahead: a 4K one is 12 MB, and a hardware decoder has few to lend. */
const FRAMES_AHEAD = 8
/** Seconds of sound decoded ahead; more than the 1 s a background tab's timers are held back. */
const SOUND_AHEAD = 1.5
/** A worker that says nothing for this long hangs on the file. */
const SILENCE_MS = 30_000
/** How often the time is told while playing. */
const TELL_MS = 200

/**
 * Plays a video the browser cannot play.
 * @param file The video file.
 * @param surface The canvas the pictures go on.
 * @param onState Told every change.
 * @returns The controls.
 */
export const createVideoPlayer = (
  file: File,
  surface: object,
  onState: (state: VideoPlayerState) => void
): VideoPlayerPort => {
  const canvas = surface as HTMLCanvasElement
  let worker: Worker | null = null
  let audio: AudioContext | null = null
  let gain: GainNode | null = null
  let volume = 1

  let status: VideoPlayerState["status"] = "loading"
  let playing = false
  let duration = 0
  let shape: PictureShape | null = null
  let fullShape: PictureShape | null = null
  let hasSound = false
  let soundUnsupported: string | undefined
  // Why it failed: the codec nothing here decodes, else the file is damaged.
  let failure: Pick<VideoPlayerState, "reason" | "codec"> = {}
  let frameTime = 0.04

  let frames: TimedFrame[] = []
  let sounds: Sound[] = []
  const sources = new Set<AudioBufferSourceNode>()
  let soundEnd = 0

  // The media time is `from` plus what the clock has moved since `at`; held still until data is there.
  let from = 0
  let at = 0
  let running = false
  let timeSource = () => performance.now() / 1000
  // Play was pressed and the sound output is not running yet; or a seek has no data yet.
  let starting = false
  let seeking = false

  let gen = 0
  let seekTo: number | undefined
  let asked = false
  let end = false
  let drawn = false
  // Time of the picture on the canvas.
  let shown = 0
  let told = 0

  let silence: ReturnType<typeof setTimeout> | undefined
  let animation = 0

  const now = () => (running ? from + timeSource() - at : from)
  const tell = () => {
    told = performance.now()
    const time = Math.max(0, duration ? Math.min(now(), duration) : now())
    onState({ status, playing, time, duration, soundUnsupported, ...failure })
  }

  const send = (request: VideoRequest) => worker?.postMessage(request)

  const stopSounds = () => {
    for (const source of sources) {
      source.onended = null
      source.stop()
    }
    sources.clear()
  }

  const schedule = (sound: Sound) => {
    const samples = sound.planes[0]?.length ?? 0
    const delay = sound.pts - now()
    // Already over: nothing to hear.
    if (!audio || !gain || !running || !samples || delay + samples / sound.sampleRate <= 0) return
    const buffer = audio.createBuffer(sound.planes.length, samples, sound.sampleRate)
    sound.planes.forEach((plane, channel) => buffer.copyToChannel(plane as Float32Array<ArrayBuffer>, channel))
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.connect(gain)
    source.start(audio.currentTime + Math.max(0, delay), Math.max(0, -delay))
    sources.add(source)
    source.onended = () => sources.delete(source)
  }

  /**
   * Starts or holds the clock and the scheduled sound with it.
   * @param go Whether it runs.
   */
  const run = (go: boolean) => {
    if (go === running) return
    from = now()
    const context = audio?.state === "running" ? audio : null
    timeSource = context ? () => context.currentTime : () => performance.now() / 1000
    at = timeSource()
    running = go
    if (go) sounds.forEach(schedule)
    else stopSounds()
  }

  const pump = () => {
    if (asked || !worker || status === "failed" || end) return
    const time = now()
    const wanted = shape ? Math.max(0, FRAMES_AHEAD - frames.length) : 0
    const hungry = hasSound && soundEnd < time + SOUND_AHEAD / 2
    if (wanted < FRAMES_AHEAD / 4 && !hungry) return
    asked = true
    send({ op: "pull", gen, seek: seekTo, frames: wanted, audioUntil: time + SOUND_AHEAD, time })
    seekTo = undefined
    silence = setTimeout(() => fail(), SILENCE_MS)
  }

  const release = () => {
    clearTimeout(silence)
    clearInterval(timer)
    cancelAnimationFrame(animation)
    stopSounds()
    for (const { frame } of frames) frame.close()
    frames = []
    sounds = []
    worker?.terminate()
    worker = null
    void audio?.close()
    audio = null
  }

  const fail = (codec?: string) => {
    release()
    failure = codec ? { reason: "unsupported", codec } : { reason: "damaged" }
    status = "failed"
    playing = false
    tell()
  }

  const show = (frame: TimedFrame) => {
    if (shape) drawUpright(canvas, frame.frame, shape)
    frame.frame.close()
    drawn = true
    shown = frame.pts
  }

  const tick = () => {
    if (status !== "ready") return pump()
    const time = now()
    // The newest picture whose time has come; older ones are late and dropped.
    let due = 0
    while (due < frames.length && frames[due].pts <= time + frameTime / 2) due++
    if (!due && !drawn && frames.length) due = 1
    if (due) {
      for (const late of frames.splice(0, due - 1)) late.frame.close()
      show(frames.shift()!)
    }
    sounds = sounds.filter(s => s.pts + (s.planes[0]?.length ?? 0) / s.sampleRate > time)
    if (playing && end && !frames.length && !sounds.length && time >= Math.max(soundEnd, duration - frameTime)) {
      run(false)
      playing = false
      from = duration || from
      tell()
    } else if (playing && performance.now() - told >= TELL_MS) tell()
    pump()
  }

  const loop = () => {
    tick()
    animation = requestAnimationFrame(loop)
  }
  // Frames stop coming in a hidden tab; the sound must go on.
  const timer = setInterval(tick, 500)

  const receive = (answer: PlayerAnswer) => {
    clearTimeout(silence)
    if (answer.type === "failed") return fail(answer.codec)
    if (answer.type === "open") {
      ;({ duration, shape, hasSound, soundUnsupported } = answer)
      fullShape = shape
      if (answer.fps) frameTime = 1 / answer.fps
      return pump()
    }
    asked = false
    if (answer.gen !== gen) {
      for (const { frame } of answer.frames) frame.close()
      return pump()
    }
    // Half the size blends the two fields of an interlaced picture that nobody deinterlaced.
    if (answer.blend && shape && fullShape === shape)
      shape = { ...shape, width: Math.round(shape.width / 2), height: Math.round(shape.height / 2) }
    else if (!answer.blend) shape = fullShape
    frames.push(...answer.frames)
    end = answer.end
    // The device's decoder may only give up once it is fed.
    if (answer.soundUnsupported && !soundUnsupported) {
      soundUnsupported = answer.soundUnsupported
      hasSound = false
      if (status === "ready") tell()
    }
    for (const sound of answer.sounds) {
      sounds.push(sound)
      soundEnd = Math.max(soundEnd, sound.pts + (sound.planes[0]?.length ?? 0) / sound.sampleRate)
      schedule(sound)
    }
    // Nothing came (a stream that ended early): the next frame of the screen asks again, not at once.
    if (!answer.frames.length && !answer.sounds.length && !end) return
    const first = status === "loading"
    if (first && shape && !frames.length && !end) return pump()
    status = "ready"
    seeking = false
    if (playing && !starting) run(true)
    if (first || !playing) tell()
    tick()
  }

  const seek = (seconds: number) => {
    if (status !== "ready") return
    const target = Math.max(0, duration ? Math.min(seconds, duration) : seconds)
    run(false)
    for (const { frame } of frames) frame.close()
    frames = []
    sounds = []
    soundEnd = target
    from = target
    seekTo = target
    gen++
    end = false
    drawn = false
    seeking = true
    tell()
    pump()
  }

  const pause = () => {
    if (!playing) return
    run(false)
    playing = false
    tell()
  }

  const step = (direction: -1 | 1) => {
    if (status !== "ready") return
    pause()
    // The next picture is usually decoded already; otherwise it is an exact seek.
    if (direction > 0 && frames.length && !seeking) {
      from = frames[0].pts
      show(frames.shift()!)
      tell()
      pump()
    } else seek(shown + direction * frameTime)
  }

  const play = () => {
    if (status !== "ready" || playing) return
    if (hasSound && !audio && typeof AudioContext === "function") {
      audio = new AudioContext()
      gain = audio.createGain()
      gain.gain.value = volume
      gain.connect(audio.destination)
    }
    if (duration && from >= duration - frameTime && end) seek(0)
    playing = true
    starting = true
    // The context must run before its clock is read.
    void (audio?.resume() ?? Promise.resolve())
      .catch(() => {})
      .then(() => {
        starting = false
        if (playing && !seeking) run(true)
        tell()
        pump()
      })
  }

  try {
    worker = spawnVideoWorker()
    worker.onmessage = ({ data }: MessageEvent<PlayerAnswer>) => receive(data)
    worker.onerror = () => fail()
    send({ op: "open", file })
    silence = setTimeout(() => fail(), SILENCE_MS)
    animation = requestAnimationFrame(loop)
  } catch {
    queueMicrotask(() => fail())
  }

  return {
    play,
    pause,
    seek,
    step,
    setVolume: value => {
      volume = Math.min(1, Math.max(0, value))
      if (gain) gain.gain.value = volume
    },
    close: release
  }
}
