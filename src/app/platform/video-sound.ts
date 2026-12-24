// The sound of one video in the worker: NATA's decoder when it has one, else the device's.
import type { OpenVideo, Packet, Sound, StreamInfo } from "./engines/video/nata-video.mjs"
import { soundConfig, toSound } from "./video-webcodecs"

/** Times the device's decoder may stop on a bad packet before the sound is given up. */
const MAX_ERRORS = 3
const WAIT_MS = 100
/** A decoded sound timed this far before the previous one's end has no time of its own. */
const STRAY_SECONDS = 0.05

/** Where the sound of a stream comes from. */
export interface SoundTrack {
  /** Whether there is a decoder. */
  readonly supported: boolean
  decode(packet: Packet): void
  /** Waits until what was fed has come out; `last` also empties the decoder. Returns what is ready. */
  take(last: boolean): Promise<Sound[]>
  /** Forgets what is inside, after a seek. */
  reset(): void
  close(): void
}

/**
 * Makes the sound track of an open video.
 * @param video The open video.
 * @param stream Its sound stream.
 * @returns The track.
 */
export const createSoundTrack = async (video: OpenVideo, stream: StreamInfo): Promise<SoundTrack> => {
  const engine = stream.decodable
  const config = engine ? null : await soundConfig(stream)
  let decoder: AudioDecoder | null = null
  let ready: Sound[] = []
  let errors = 0
  // Where the decoded sound ends: transport streams pack several frames and time only the first of them.
  let next = 0

  const stop = () => {
    if (decoder && decoder.state !== "closed") decoder.close()
    decoder = null
  }

  const feed = (packet: Packet) => {
    if (!decoder) {
      decoder = new AudioDecoder({
        output: data => {
          const sound = toSound(data)
          if (sound.pts < next - STRAY_SECONDS) sound.pts = next
          next = sound.pts + (sound.planes[0]?.length ?? 0) / sound.sampleRate
          ready.push(sound)
        },
        error: () => {
          errors++
          decoder = null
        }
      })
      decoder.configure(config!)
    }
    decoder.decode(
      new EncodedAudioChunk({
        type: "key",
        timestamp: Math.round(packet.pts * 1e6),
        data: packet.data as BufferSource
      })
    )
  }

  return {
    get supported() {
      return (engine || config !== null) && errors <= MAX_ERRORS
    },
    decode: packet => {
      if (errors > MAX_ERRORS) return
      try {
        if (engine) ready.push(...video.decodeAudio(packet))
        else if (config) feed(packet)
      } catch {
        errors++
        stop()
      }
    },
    take: async last => {
      try {
        if (engine) {
          if (last && errors <= MAX_ERRORS) ready.push(...video.decodeAudio(null))
        } else if (last) await decoder?.flush()
        else
          while (decoder && decoder.decodeQueueSize > 0)
            await new Promise<void>(resolve => {
              const timer = setTimeout(resolve, WAIT_MS)
              decoder!.addEventListener("dequeue", () => (clearTimeout(timer), resolve()), { once: true })
            })
      } catch {
        errors++
        stop()
      }
      // Outputs that are on their way arrive with this turn of the loop.
      await new Promise(resolve => setTimeout(resolve))
      const taken = ready
      ready = []
      return taken
    },
    reset: () => {
      stop()
      ready = []
      next = 0
    },
    close: stop
  }
}
