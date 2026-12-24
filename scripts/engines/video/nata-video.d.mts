/** NATA's video engine (FFmpeg libraries as WASM). Runs in a Web Worker; calls are synchronous; the file is never read whole. */
export interface VideoSource {
  size: number
  read(offset: number, length: number): Uint8Array
}
export interface StreamInfo {
  index: number
  kind: "video" | "audio"
  codec: string // short name: h264, hevc, mpeg2video, wmv3, aac ...
  decodable: boolean // false: no decoder built in (decodeVideo/decodeAudio throw), for WebCodecs or <video>
  codecString: string | null // WebCodecs string (avc1.64001f, hvc1..., mp4a.40.2) when WebCodecs could know it
  description: Uint8Array | null // avcC / hvcC / AudioSpecificConfig for WebCodecs; null = Annex B / none
  width: number
  height: number // coded size (video)
  displayWidth: number
  displayHeight: number // after pixel aspect, before rotation
  rotation: 0 | 90 | 180 | 270 // clockwise turn needed to show it upright
  fps: number
  interlaced: boolean
  sampleRate: number
  channels: number // audio; 0 = unknown (only without a decoder: DTS, LATM)
}
export interface VideoInfo {
  container: string
  duration: number /* s, 0 = unknown */
  bitrate: number
  tags: Record<string, string> // container tags as found (creation_time, com.apple.quicktime.make, ...)
  streams: StreamInfo[]
  video: number
  audio: number // best stream index, -1 = none
}
export interface Packet {
  stream: number
  pts: number /* s */
  duration: number
  key: boolean
  data: Uint8Array
}
export interface Picture {
  pts: number
  width: number
  height: number
  data: Uint8Array /* tight I420, 8 bit */
  matrix: "bt601" | "bt709" | "bt2020"
  fullRange: boolean
}
export interface Sound {
  pts: number
  sampleRate: number
  planes: Float32Array[] /* 1 or 2 */
}
export interface OpenVideo {
  info: VideoInfo
  next(): Packet | null // demuxed packet of the best video/audio stream, null at the end
  seek(seconds: number): void // to the key frame at or before; resets the decoders
  decodeVideo(packet: Packet | null, maxSide?: number): Picture[] // null flushes; deinterlaced; scaled down to maxSide
  decodeAudio(packet: Packet | null): Sound[] // mixed down to at most stereo
  close(): void
}
export interface NataVideo {
  decoders: string[] // names of the built-in decoders
  open(source: VideoSource): OpenVideo
} // throws Error on an unreadable file; instance stays usable
declare function createNataVideo(options?: { wasmBinary?: ArrayBuffer | Uint8Array }): Promise<NataVideo>
export default createNataVideo
