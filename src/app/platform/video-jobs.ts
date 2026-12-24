// The worker's one-off jobs: what a video's headers say, and one picture of it for the thumbnail.
import type { VideoFacts } from "@/core/ports"
import type { OpenVideo, Packet, Picture, StreamInfo } from "./engines/video/nata-video.mjs"
import { drawUpright, pictureShape, toFrame, type PictureShape } from "./video-frame"
import { pictureConfig } from "./video-webcodecs"

/** Longest side of a thumbnail, the same as the browser's path. */
const MAX_SIDE = 512
/** Mean brightness (0-255) under which a picture tells the user nothing. */
const NEARLY_BLACK = 20
/** Packets read for one picture before giving up on the place. */
const MAX_PACKETS = 1500
/** Video packets given to the device's decoder for one picture: a field pair and its neighbours. */
const PICTURE_PACKETS = 3

/**
 * The facts the app keeps of a video.
 * @param video The open video.
 * @returns The facts.
 */
export const videoFacts = ({ info }: OpenVideo): VideoFacts => {
  const picture = info.streams.find(s => s.index === info.video)
  const sound = info.streams.find(s => s.index === info.audio)
  return {
    duration: info.duration,
    width: picture?.width ?? 0,
    height: picture?.height ?? 0,
    fps: picture?.fps ?? 0,
    videoCodec: picture?.codec,
    audioCodec: sound?.codec,
    bitrate: info.bitrate,
    tags: info.tags
  }
}

/**
 * The next video packet.
 * @param video The open video.
 * @returns The packet, or null at the end.
 */
const videoPacket = (video: OpenVideo): Packet | null => {
  for (let read = 0; read < MAX_PACKETS; read++) {
    const packet = video.next()
    if (!packet || packet.stream === video.info.video) return packet
  }
  return null
}

/**
 * The first picture after the key frame before a time, decoded by NATA's engine.
 * @param video The open video.
 * @param seconds The time.
 * @returns The picture, or null.
 */
const enginePicture = (video: OpenVideo, seconds: number): Picture | null => {
  video.seek(seconds)
  for (let read = 0; read < MAX_PACKETS; read++) {
    const packet = videoPacket(video)
    const [first] = video.decodeVideo(packet, MAX_SIDE)
    if (first || !packet) return first ?? null
  }
  return null
}

/**
 * The key frame before a time, decoded by this device.
 * @param video The open video.
 * @param config The device's decoder setup.
 * @param seconds The time.
 * @returns The frame, which the caller closes, or null.
 */
const devicePicture = async (
  video: OpenVideo,
  config: VideoDecoderConfig,
  seconds: number
): Promise<VideoFrame | null> => {
  video.seek(seconds)
  const frames: VideoFrame[] = []
  const decoder = new VideoDecoder({ output: frame => void frames.push(frame), error: () => {} })
  try {
    decoder.configure(config)
    let packet = videoPacket(video)
    while (packet && !packet.key) packet = videoPacket(video)
    for (let fed = 0; packet && fed < PICTURE_PACKETS; fed++, packet = videoPacket(video))
      decoder.decode(
        new EncodedVideoChunk({
          type: packet.key ? "key" : "delta",
          timestamp: Math.round(packet.pts * 1e6),
          data: packet.data as BufferSource
        })
      )
    await decoder.flush()
  } catch {
    // What came out before the error is still a picture.
  } finally {
    if (decoder.state !== "closed") decoder.close()
  }
  for (const other of frames.slice(1)) other.close()
  return frames[0] ?? null
}

/**
 * How bright a drawn picture is.
 * @param canvas The canvas.
 * @returns The mean brightness, 0-255.
 */
const light = (canvas: OffscreenCanvas): number => {
  const context = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  let sum = 0
  for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2]
  return sum / Math.max(1, (data.length / 4) * 3)
}

/**
 * Draws a frame upright on a new canvas and closes it.
 * @param frame The frame.
 * @param shape Its shape.
 * @returns The canvas, or null without a frame or a 2D context.
 */
const draw = (frame: VideoFrame | null, shape: PictureShape): OffscreenCanvas | null => {
  if (!frame) return null
  const canvas = new OffscreenCanvas(1, 1)
  try {
    return drawUpright(canvas, frame, shape) ? canvas : null
  } finally {
    frame.close()
  }
}

/**
 * How to get a picture of a stream: NATA's decoder, else the device's.
 * @param video The open video.
 * @param stream Its picture stream.
 * @returns The picture at a time, or null without a decoder.
 */
const pictureSource = async (video: OpenVideo, stream: StreamInfo) => {
  if (stream.decodable)
    return async (seconds: number) => {
      const picture = enginePicture(video, seconds)
      return picture && toFrame(picture)
    }
  const config = await pictureConfig(stream)
  return config && ((seconds: number) => devicePicture(video, config, seconds))
}

/**
 * A JPEG of one picture of the video that is not nearly black, upright.
 * @param video The open video.
 * @returns The JPEG, or null when no picture can be decoded.
 */
export const videoPicture = async (video: OpenVideo): Promise<Blob | null> => {
  const stream = video.info.streams.find(s => s.index === video.info.video)
  const at = stream && (await pictureSource(video, stream))
  if (!at) return null
  const shape = pictureShape(stream, MAX_SIDE)
  const length = video.info.duration
  let canvas = draw(await at(length ? Math.min(length * 0.1, 3) : 1), shape) ?? draw(await at(0), shape)
  if (!canvas) return null
  if (light(canvas) < NEARLY_BLACK) {
    const later = draw(await at(length ? Math.min(length * 0.5, 10) : 3), shape)
    if (later && light(later) > light(canvas)) canvas = later
  }
  return canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 })
}
