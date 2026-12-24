// The worker's side of playing one video: packets to pictures (the device's WebCodecs or NATA's engine) and sound.
import type { OpenVideo, Packet, Sound } from "./engines/video/nata-video.mjs"
import { PICTURE_MAX_SIDE, toFrame } from "./video-frame"
import { isDisposable } from "./video-packets"
import { createSoundTrack } from "./video-sound"
import { pictureConfig, UnsupportedCodec } from "./video-webcodecs"
import type { TimedFrame } from "./video-protocol.types"

/** Video packets kept waiting while sound is read ahead: a file without interleave must not fill the memory. */
const MAX_QUEUED = 900
/** Chunks the decoder may hold back (reordering) before waiting for it. */
const MAX_IN_FLIGHT = 18
/** Chunks fed without any picture coming out before WebCodecs is given up. */
const GIVE_UP_AFTER = 90
const WAIT_MS = 100
/** Seconds the pictures may be behind the clock before non-reference ones are left out. */
const BEHIND = 0.1
/** Seconds behind before jumping to a newer key frame. */
const FAR_BEHIND = 0.3
/** Time one answer may take once it has a picture: a slow decoder must not hand them over in late bunches. */
const ANSWER_MS = 40
/** Times the device's decoder may stop on a bad picture, when NATA has no decoder to go on with. */
const MAX_ERRORS = 3

/** One run of a video: what was asked for and what is ready. */
export interface VideoStream {
  /** The codec of a sound nothing here can decode: the picture plays without it. */
  readonly soundUnsupported: string | undefined
  seek(seconds: number): void
  /** `time` is where the clock is: pictures behind it make the stream do less work. */
  pull(
    frames: number,
    audioUntil: number,
    time?: number
  ): Promise<{ frames: TimedFrame[]; sounds: Sound[]; end: boolean; blend: boolean; soundUnsupported?: string }>
  close(): void
}

/**
 * Makes the stream of an open video.
 * @param video The engine's open video.
 * @returns The stream; rejects with UnsupportedCodec when nothing here can show the file.
 */
export const createVideoStream = async (video: OpenVideo): Promise<VideoStream> => {
  const { info } = video
  const picture = info.streams.find(s => s.index === info.video)
  const sound = info.streams.find(s => s.index === info.audio)
  const config = picture ? await pictureConfig(picture) : null
  const engine = Boolean(picture?.decodable)
  if (picture && !config && !engine) throw new UnsupportedCodec(picture.codec)
  const track = sound ? await createSoundTrack(video, sound) : null
  if (!picture && !track?.supported) throw new UnsupportedCodec(sound?.codec ?? "")
  const frameTime = picture?.fps ? 1 / picture.fps : 0.04
  const annexB = !picture?.description
  let now = 0
  // WebCodecs does not deinterlace: the engine decodes interlaced pictures when it can, else they are blended.
  let useHardware = config !== null && !(picture!.interlaced && engine)
  let errors = 0
  let waitForKey = false

  let decoder: VideoDecoder | null = null
  let broken = false
  let inFlight = 0
  let silent = 0
  let wake = () => {}

  let queue: Packet[] = []
  let ready: TimedFrame[] = []
  let sounds: Sound[] = []
  let demuxed = false
  let flushed = false
  // Seeking: pictures and sound that end before these are decoded and thrown away.
  let videoFrom = 0
  let audioFrom = 0
  let audioAt = 0
  let lastPts = -frameTime
  // Whether a picture was kept since the last seek, and ever.
  let kept = false
  let shownAny = false
  // Whether the device's decoder ever gave a picture.
  let decodedAny = false
  // The last thrown-away picture: what a seek past the end still shows.
  let spare: TimedFrame | null = null

  const keep = (frame: TimedFrame) => {
    spare?.frame.close()
    spare = null
    if (frame.pts + frameTime <= videoFrom) spare = frame
    else {
      lastPts = frame.pts
      kept = true
      shownAny = true
      ready.push(frame)
    }
  }

  const startDecoder = () => {
    decoder = new VideoDecoder({
      output: frame => {
        inFlight = Math.max(0, inFlight - 1)
        silent = 0
        decodedAny = true
        keep({ pts: frame.timestamp / 1e6, frame })
        wake()
      },
      error: () => {
        broken = true
        wake()
      }
    })
    decoder.configure(config!)
    inFlight = 0
    silent = 0
  }

  const stopDecoder = () => {
    if (decoder && decoder.state !== "closed") decoder.close()
    decoder = null
  }

  const dropFrames = () => {
    for (const { frame } of ready) frame.close()
    ready = []
    spare?.frame.close()
    spare = null
  }

  const keepSounds = (decoded: Sound[]) => {
    for (const sound of decoded) {
      const length = (sound.planes[0]?.length ?? 0) / sound.sampleRate
      if (sound.pts + length > audioFrom) sounds.push(sound)
    }
  }

  const readPacket = () => {
    const packet = video.next()
    if (!packet) {
      demuxed = true
    } else if (packet.stream === info.audio) {
      track!.decode(packet)
      audioAt = Math.max(audioAt, packet.pts + packet.duration)
    } else if (packet.stream === info.video) queue.push(packet)
  }

  /**
   * Back to the key frame before `seconds`; what ends before the two times is not given again.
   * @param seconds Where to decode from.
   * @param pictureFrom Pictures that end before this are thrown away.
   * @param soundFrom Sound that ends before this is thrown away.
   */
  const restart = (seconds: number, pictureFrom: number, soundFrom: number) => {
    video.seek(seconds)
    stopDecoder()
    track?.reset()
    queue = []
    demuxed = false
    flushed = false
    videoFrom = pictureFrom
    audioFrom = soundFrom
    audioAt = soundFrom
  }

  /** Waits for the decoder to move, or a moment. */
  const moved = () =>
    new Promise<void>(resolve => {
      const done = () => {
        clearTimeout(timer)
        decoder?.removeEventListener("dequeue", done)
        wake = () => {}
        resolve()
      }
      const timer = setTimeout(() => {
        inFlight = Math.max(0, inFlight - 1) // a chunk that gives no picture must not stall the rest
        done()
      }, WAIT_MS)
      wake = done
      decoder?.addEventListener("dequeue", done)
    })

  const decodeInHardware = async (packet: Packet) => {
    if (!decoder) startDecoder()
    decoder!.decode(
      new EncodedVideoChunk({
        type: packet.key ? "key" : "delta",
        timestamp: Math.round(packet.pts * 1e6),
        data: packet.data as BufferSource
      })
    )
    inFlight++
    silent++
    // Always yields once, so pictures that are done arrive.
    await new Promise(resolve => setTimeout(resolve))
    while (!broken && (decoder!.decodeQueueSize >= 4 || inFlight >= MAX_IN_FLIGHT)) await moved()
  }

  /** Drops the waiting packets before the newest key frame the clock has passed. */
  const catchUp = () => {
    while (!demuxed && queue.length < MAX_QUEUED && (queue.at(-1)?.pts ?? -1) < now) readPacket()
    const key = queue.findLastIndex(packet => packet.key && packet.pts <= now)
    if (key > 0) queue.splice(0, key)
  }

  /** One step towards the next picture. */
  const step = async () => {
    while (!queue.length && !demuxed) readPacket()
    const packet = queue.shift()
    // Judged by this packet's own time: a picture that starts after the sound is not late.
    const late = packet !== undefined && now - packet.pts > BEHIND
    if (useHardware) {
      if (late && packet && !packet.key && picture!.codec === "h264" && isDisposable(packet.data, annexB)) return
      if (waitForKey) {
        if (packet && !packet.key) return
        waitForKey = false
      }
      try {
        if (packet) await decodeInHardware(packet)
        else {
          await decoder?.flush()
          flushed = true
          // A short file whose decoder took everything and gave nothing.
          if (!decodedAny) broken = true
        }
      } catch {
        broken = true
      }
      if (!broken && silent <= GIVE_UP_AFTER) return
      if (engine) {
        // WebCodecs gave up midway: the engine goes on from the last picture.
        useHardware = false
        // What is ready stays; pictures and sound already given do not come again.
        const next = Math.max(lastPts + frameTime * 1.5, videoFrom)
        restart(Math.max(lastPts, videoFrom, 0), next, Math.max(audioAt, audioFrom))
        return
      }
      // Said to be supported and gave nothing at all, or a damaged file.
      if (!shownAny) throw new UnsupportedCodec(picture!.codec)
      if (++errors > MAX_ERRORS) throw new Error("damaged video")
      stopDecoder()
      broken = false
      silent = 0
      waitForKey = true
      return
    }
    for (const decoded of video.decodeVideo(packet ?? null, PICTURE_MAX_SIDE))
      keep({ pts: decoded.pts, frame: toFrame(decoded) })
    if (!packet) flushed = true
  }

  return {
    get soundUnsupported() {
      return sound && !track!.supported ? sound.codec : undefined
    },
    seek: seconds => {
      broken = false
      waitForKey = false
      dropFrames()
      sounds = []
      restart(seconds, seconds, seconds)
      lastPts = seconds - frameTime
      kept = false
    },
    pull: async (frames, audioUntil, time = 0) => {
      now = time
      const started = performance.now()
      while (track && !demuxed && audioAt < audioUntil && queue.length < MAX_QUEUED) readPacket()
      if (picture) {
        if (now - lastPts > FAR_BEHIND && !flushed) catchUp()
        while (ready.length < frames && !flushed && !(ready.length && performance.now() - started > ANSWER_MS))
          await step()
        if (flushed && !kept && spare) {
          kept = true
          ready.push(spare)
          spare = null
        }
      } else flushed = true
      if (track) keepSounds(await track.take(demuxed))
      const answer = {
        frames: ready.sort((a, b) => a.pts - b.pts),
        sounds,
        // Half size when drawn blends the fields.
        blend: useHardware && Boolean(picture?.interlaced),
        soundUnsupported: sound && !track!.supported ? sound.codec : undefined,
        end: flushed && (!track || demuxed)
      }
      ready = []
      sounds = []
      return answer
    },
    close: () => {
      stopDecoder()
      track?.close()
      dropFrames()
    }
  }
}
