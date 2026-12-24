// HEVC pictures of a HEIF file, decoded by the device (WebCodecs): NATA has no decoder of its own for them.
import type { Pixels } from "./decoded-image"
import { place } from "./heif-geometry"
import type { HeifNclx, HeifPicture } from "./heif-reader"

/** A decoder that has not finished by then never will. */
const DECODE_LIMIT_MS = 15_000

/** The answer for a picture this device cannot decode, as against a damaged one (`null`). */
export const UNSUPPORTED = "unsupported"

/**
 * The WebCodecs name of an HEVC stream (ISO/IEC 14496-15, annex E).
 * @param config Its decoder configuration record (`hvcC`).
 * @returns Such as `hvc1.1.6.L93.B0`.
 */
export const hevcCodec = (config: Uint8Array): string => {
  const view = new DataView(config.buffer, config.byteOffset, config.byteLength)
  const space = ["", "A", "B", "C"][config[1] >> 6]
  let flags = view.getUint32(2)
  let reversed = 0
  for (let i = 0; i < 32; i++, flags >>>= 1) reversed = reversed * 2 + (flags & 1)
  const constraints = Array.from(config.subarray(6, 12))
  while (constraints.at(-1) === 0) constraints.pop()
  const tier = config[1] & 0x20 ? "H" : "L"
  return [
    "hvc1",
    `${space}${config[1] & 31}`,
    reversed.toString(16).toUpperCase(),
    `${tier}${view.getUint8(12)}`,
    ...constraints.map(byte => byte.toString(16).toUpperCase())
  ].join(".")
}

const PRIMARIES: Record<number, string> = { 1: "bt709", 5: "bt470bg", 6: "smpte170m", 9: "bt2020", 12: "smpte432" }
const TRANSFERS: Record<number, string> = {
  1: "bt709",
  6: "smpte170m",
  8: "linear",
  13: "iec61966-2-1",
  16: "pq",
  18: "hlg"
}
const MATRICES: Record<number, string> = { 0: "rgb", 1: "bt709", 5: "bt470bg", 6: "smpte170m", 9: "bt2020-ncl" }

/**
 * How the browser is to turn the decoder's YUV into the canvas's RGB. With an ICC profile the pixel values have to
 * stay in the file's own colours (the profile travels on to the JPEG), so the browser is told they are sRGB and
 * converts nothing but YUV to RGB.
 * @param picture The picture.
 * @param found What the decoder read from the stream, for a file that describes its colour by ICC profile only.
 * @returns The override, or `undefined` to leave it to the stream.
 */
const colorSpace = ({ icc, nclx }: HeifPicture, found?: VideoColorSpace): VideoColorSpaceInit | undefined => {
  const named = <T>(table: Record<number, string>, key: keyof HeifNclx) =>
    (nclx ? (table[nclx[key] as number] ?? null) : null) as T
  if (!icc) {
    if (!nclx) return
    return {
      primaries: named<VideoColorPrimaries>(PRIMARIES, "primaries"),
      transfer: named<VideoTransferCharacteristics>(TRANSFERS, "transfer"),
      matrix: named<VideoMatrixCoefficients>(MATRICES, "matrix"),
      fullRange: nclx.fullRange
    }
  }
  return {
    primaries: "bt709",
    transfer: "iec61966-2-1",
    matrix: named<VideoMatrixCoefficients>(MATRICES, "matrix") ?? found?.matrix ?? "smpte170m",
    fullRange: nclx?.fullRange ?? found?.fullRange ?? true
  }
}

/** One coded picture, ready to decode. */
interface Chunk {
  /** Its decoder configuration record. */
  config: Uint8Array
  data: Uint8Array
}

const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((byte, i) => byte === b[i])

/**
 * Decode chunks and hand each frame to `draw`, closing it at once. A tile with parameter sets of its own gets the
 * decoder configured again first: with another tile's it would come out wrong without an error.
 * @param config The decoder's configuration, made for the first chunk.
 * @param chunks The coded pictures.
 * @param draw Takes a frame and the number of its chunk.
 * @returns True when a frame came out for every chunk.
 */
const run = async (
  config: VideoDecoderConfig,
  chunks: Chunk[],
  draw: (frame: VideoFrame, index: number) => void
): Promise<boolean> => {
  let frames = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let fail: (error: unknown) => void
  const failed = new Promise<never>((_, reject) => (fail = reject))
  const decoder = new VideoDecoder({
    output: frame => {
      try {
        draw(frame, frame.timestamp)
        frames++
      } catch (error) {
        fail(error)
      } finally {
        frame.close()
      }
    },
    error: error => fail(error)
  })
  const flush = () => Promise.race([failed, decoder.flush()]) // an error that came first wins
  try {
    timer = setTimeout(() => fail(new Error("decoder silent")), DECODE_LIMIT_MS)
    decoder.configure(config)
    let current = chunks[0].config
    for (const [timestamp, { config: own, data }] of chunks.entries()) {
      if (!sameBytes(own, current)) {
        await flush()
        current = own
        decoder.configure({ ...config, codec: hevcCodec(own), description: own })
      }
      decoder.decode(new EncodedVideoChunk({ type: "key", timestamp, data }))
    }
    await flush()
    return frames === chunks.length
  } finally {
    clearTimeout(timer)
    if (decoder.state !== "closed") decoder.close()
  }
}

/**
 * Decode an HEVC picture, turned upright and no larger than asked: every tile is drawn scaled down as it arrives, so
 * the whole picture is never in memory at its full size.
 * @param picture The picture.
 * @param maxDim Longest side of the result.
 * @returns The pixels, `"unsupported"` when this device has no HEVC decoder for it, or `null` when it is damaged.
 */
export const decodeHevc = async (
  picture: HeifPicture,
  maxDim: number
): Promise<Pixels | typeof UNSUPPORTED | null> => {
  if (typeof VideoDecoder !== "function") return UNSUPPORTED
  const { samples, columns, tileWidth, tileHeight } = picture
  const upright = place(picture.width, picture.height, picture.transforms)
  const scale = Math.min(1, maxDim / Math.max(upright.width, upright.height))
  const at = (value: number) => Math.round(value * scale)
  const coded = new OffscreenCanvas(Math.max(1, at(picture.width)), Math.max(1, at(picture.height)))
  const paint = coded.getContext("2d")
  if (!paint) return null
  paint.imageSmoothingQuality = "high"
  const draw = (frame: VideoFrame, index: number) => {
    const x = (index % columns) * tileWidth
    const y = Math.floor(index / columns) * tileHeight
    // A frame may be coded larger than the picture it holds; what is outside the tile is left out.
    const width = Math.min(tileWidth, frame.displayWidth)
    const height = Math.min(tileHeight, frame.displayHeight)
    paint.drawImage(frame, 0, 0, width, height, at(x), at(y), at(x + width) - at(x), at(y + height) - at(y))
  }

  try {
    const description = samples[0].config
    let config: VideoDecoderConfig = {
      codec: hevcCodec(description),
      codedWidth: tileWidth,
      codedHeight: tileHeight,
      description,
      colorSpace: colorSpace(picture)
    }
    if (!(await VideoDecoder.isConfigSupported(config)).supported) return UNSUPPORTED
    const chunks = await Promise.all(samples.map(async s => ({ config: s.config, data: await s.data() })))
    if (picture.icc && !picture.nclx) {
      // Only the stream knows its matrix and range: ask it with the first tile.
      let found: VideoColorSpace | undefined
      await run(config, chunks.slice(0, 1), frame => (found = frame.colorSpace))
      config = { ...config, colorSpace: colorSpace(picture, found) }
    }
    if (!(await run(config, chunks, draw))) return null
  } catch (error) {
    return (error as Error)?.name === "NotSupportedError" ? UNSUPPORTED : null
  }

  const width = Math.max(1, at(upright.width))
  const height = Math.max(1, at(upright.height))
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext("2d")
  if (!context) return null
  const [a, b, c, d, e, f] = upright.matrix
  // Coded pixels sit on a canvas already scaled: only the shifts have to be scaled here.
  context.setTransform(a, b, c, d, at(e), at(f))
  context.drawImage(coded, 0, 0)
  return context.getImageData(0, 0, width, height)
}
