// Turning the engine's pictures into VideoFrames, and drawing a frame the right way up.
import type { Picture, StreamInfo } from "./engines/video/nata-video.mjs"

/** Longest side of a decoded or drawn picture: more is not seen on screen and costs software decoding dearly. */
export const PICTURE_MAX_SIDE = 1920

/** How a video's pictures are shown: size after pixel aspect, before rotation, and the turn that stands them up. */
export interface PictureShape {
  width: number
  height: number
  rotation: StreamInfo["rotation"]
}

const COLORS = {
  bt601: { matrix: "smpte170m", primaries: "smpte170m", transfer: "smpte170m" },
  bt709: { matrix: "bt709", primaries: "bt709", transfer: "bt709" },
  bt2020: { matrix: "bt2020-ncl", primaries: "bt2020", transfer: "bt709" }
} as const

/**
 * The shape of a video stream's pictures, scaled down to what is worth drawing.
 * @param stream The video stream.
 * @param maxSide Longest side.
 * @returns The shape.
 */
export const pictureShape = (stream: StreamInfo, maxSide = PICTURE_MAX_SIDE): PictureShape => {
  const width = stream.displayWidth || stream.width
  const height = stream.displayHeight || stream.height
  const scale = Math.min(1, maxSide / Math.max(width, height, 1))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    rotation: stream.rotation
  }
}

/**
 * A picture of the engine as a VideoFrame. The caller closes it.
 * @param picture A tight I420 picture.
 * @returns The frame.
 */
export const toFrame = (picture: Picture): VideoFrame =>
  new VideoFrame(picture.data as BufferSource, {
    format: "I420",
    codedWidth: picture.width,
    codedHeight: picture.height,
    timestamp: Math.round(picture.pts * 1e6),
    // bt2020-ncl is in WebCodecs, not yet in TypeScript's names.
    colorSpace: { ...COLORS[picture.matrix], fullRange: picture.fullRange } as VideoColorSpaceInit
  })

/**
 * Sizes the canvas to the upright picture and draws the frame on it.
 * @param canvas A canvas or OffscreenCanvas.
 * @param frame The frame.
 * @param shape Its shape.
 * @returns False when the canvas has no 2D context.
 */
export const drawUpright = (
  canvas: HTMLCanvasElement | OffscreenCanvas,
  frame: CanvasImageSource,
  shape: PictureShape
): boolean => {
  const { width, height, rotation } = shape
  const turned = rotation === 90 || rotation === 270
  const wide = turned ? height : width
  const high = turned ? width : height
  if (canvas.width !== wide) canvas.width = wide
  if (canvas.height !== high) canvas.height = high
  const context = canvas.getContext("2d") as CanvasRenderingContext2D | null
  if (!context) return false
  context.save()
  context.translate(wide / 2, high / 2)
  context.rotate((rotation * Math.PI) / 180)
  context.drawImage(frame, -width / 2, -height / 2, width, height)
  context.restore()
  return true
}
