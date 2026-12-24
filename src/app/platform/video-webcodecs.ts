// The decoders of this device (WebCodecs), for what NATA ships no decoder for: asking whether it has one, and sound.
import type { Sound, StreamInfo } from "./engines/video/nata-video.mjs"

/** Neither NATA nor this device has a decoder for the codec. */
export class UnsupportedCodec extends Error {
  codec: string
  constructor(codec: string) {
    super(`no decoder for ${codec}`)
    this.codec = codec
  }
}

const supported = async <Config>(
  ask: (config: Config) => Promise<{ supported?: boolean }>,
  config: Config
): Promise<Config | null> => {
  try {
    return (await ask(config)).supported ? config : null
  } catch {
    return null
  }
}

/**
 * The WebCodecs setup of a picture stream.
 * @param stream The video stream.
 * @returns The setup, or null when this device cannot decode it.
 */
export const pictureConfig = async (stream: StreamInfo): Promise<VideoDecoderConfig | null> => {
  if (typeof VideoDecoder !== "function" || !stream.codecString) return null
  return supported(config => VideoDecoder.isConfigSupported(config), {
    codec: stream.codecString,
    codedWidth: stream.width,
    codedHeight: stream.height,
    ...(stream.description && { description: stream.description })
  })
}

/**
 * The WebCodecs setup of a sound stream.
 * @param stream The sound stream.
 * @returns The setup, or null when this device cannot decode it.
 */
export const soundConfig = async (stream: StreamInfo): Promise<AudioDecoderConfig | null> => {
  if (typeof AudioDecoder !== "function" || !stream.codecString) return null
  return supported(config => AudioDecoder.isConfigSupported(config), {
    codec: stream.codecString,
    sampleRate: stream.sampleRate,
    numberOfChannels: stream.channels,
    ...(stream.description && { description: stream.description })
  })
}

/**
 * Decoded sound as planes, for Web Audio (which mixes more than two channels down itself). Closes it.
 * @param data The decoder's output.
 * @returns The sound.
 */
export const toSound = (data: AudioData): Sound => {
  const planes = Array.from({ length: data.numberOfChannels }, (_, planeIndex) => {
    const plane = new Float32Array(data.numberOfFrames)
    data.copyTo(plane, { planeIndex, format: "f32-planar" })
    return plane
  })
  const sound = { pts: data.timestamp / 1e6, sampleRate: data.sampleRate, planes }
  data.close()
  return sound
}
