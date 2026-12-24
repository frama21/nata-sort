// A fake of the video engine's contract, and of the browser parts the video code touches.
import type { OpenVideo, Packet, Picture, Sound, StreamInfo, VideoInfo } from "../../engines/video/nata-video.mjs"

export const stream = (over: Partial<StreamInfo> = {}): StreamInfo => ({
  index: 0,
  kind: "video",
  codec: "h264",
  decodable: false,
  codecString: "avc1.64001f",
  description: null,
  width: 640,
  height: 360,
  displayWidth: 640,
  displayHeight: 360,
  rotation: 0,
  fps: 10,
  interlaced: false,
  sampleRate: 0,
  channels: 0,
  ...over
})

export const audioStream = (over: Partial<StreamInfo> = {}): StreamInfo =>
  stream({
    index: 1,
    kind: "audio",
    codec: "aac",
    codecString: "mp4a.40.2",
    sampleRate: 100,
    channels: 1,
    fps: 0,
    ...over
  })

/** Streams NATA decodes itself. */
export const ownStreams = (): StreamInfo[] => [
  stream({ codec: "mpeg4", codecString: null, decodable: true }),
  audioStream({ codec: "mp3", codecString: "mp3", decodable: true })
]

/**
 * A video of `seconds` s: 10 pictures a second with a key frame each second, and a sound packet per picture.
 * @param options What differs from that.
 */
export const fakeVideo = (
  options: {
    seconds?: number
    streams?: StreamInfo[]
    info?: Partial<VideoInfo>
    /** Brightness of the picture at a time. */
    light?: (pts: number) => number
    /** No picture can be decoded. */
    blind?: boolean
  } = {}
) => {
  const { seconds = 2, streams = [stream(), audioStream()], light = () => 100, blind } = options
  const video = streams.find(s => s.kind === "video")
  const audio = streams.find(s => s.kind === "audio")
  const packets: Packet[] = []
  for (let i = 0; i < seconds * 10; i++) {
    const common = { pts: i / 10, duration: 0.1, data: new Uint8Array([i]) }
    if (video) packets.push({ stream: video.index, key: i % 10 === 0, ...common })
    if (audio) packets.push({ stream: audio.index, key: true, ...common })
  }
  let at = 0
  const calls = {
    seeks: [] as number[],
    decoded: 0,
    closed: 0,
    maxSides: [] as (number | undefined)[]
  }
  const open: OpenVideo = {
    info: {
      container: "mp4",
      duration: seconds,
      bitrate: 1000,
      tags: {},
      streams,
      video: video?.index ?? -1,
      audio: audio?.index ?? -1,
      ...options.info
    },
    next: () => packets[at++] ?? null,
    seek: to => {
      calls.seeks.push(to)
      const key = Math.floor(Math.min(to, seconds - 0.1))
      at = packets.findIndex(p => p.pts >= key)
    },
    decodeVideo: (packet, maxSide): Picture[] => {
      calls.maxSides.push(maxSide)
      if (!packet || blind) return []
      calls.decoded++
      return [
        {
          pts: packet.pts,
          width: 4,
          height: 2,
          data: new Uint8Array(12).fill(light(packet.pts)),
          matrix: "bt709",
          fullRange: false
        }
      ]
    },
    decodeAudio: (packet): Sound[] =>
      packet ? [{ pts: packet.pts, sampleRate: 100, planes: [new Float32Array(10)] }] : [],
    close: () => void calls.closed++
  }
  return { open, calls, packets }
}

export let openFrames = 0

/** Stands in for VideoFrame: remembers how it was made and whether it was closed. */
export class FakeFrame {
  timestamp: number
  closed = false
  data: unknown
  init: { timestamp: number }
  constructor(data: unknown, init: { timestamp: number }) {
    this.data = data
    this.init = init
    this.timestamp = init.timestamp
    openFrames++
  }
  close() {
    if (this.closed) return
    this.closed = true
    openFrames--
  }
}

export const resetFrames = () => {
  openFrames = 0
}
