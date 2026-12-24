import type { VideoFacts } from "../../ports/index.ts"
import { CODEC_LABELS, CODEC_NAMES, NEEDS_VIDEO_ENGINE } from "../constants/index.ts"
import type { PhotoMetadata } from "../types/index.ts"
import { megapixelsFrom, str, toNum } from "./metadata.helpers.ts"

/**
 * Whether a video must be played by the app's own engine without trying the browser first.
 * @param name The file name.
 * @returns True for a container no browser opens.
 */
export const needsVideoEngine = (name: string): boolean => NEEDS_VIDEO_ENGINE.test(name)

/**
 * A codec's name as a user knows it.
 * @param codec The engine's short name.
 * @returns The name.
 */
export const codecName = (codec: string): string => CODEC_NAMES[codec] ?? codec.toUpperCase()

const codecLabel = (codec: string | undefined): string | undefined => {
  if (!codec) return undefined
  if (codec.startsWith("pcm_")) return "PCM"
  return CODEC_LABELS[codec] ?? codec.toUpperCase()
}

/**
 * The metadata of a video from what its headers say.
 * @param facts The engine's answer.
 * @param base The metadata of a file nothing is known about.
 * @returns The metadata.
 */
export const videoMetadata = (facts: VideoFacts, base: PhotoMetadata): PhotoMetadata => {
  const { tags, width, height } = facts
  return {
    ...base,
    cameraMake: str(
      tags["com.apple.quicktime.make"],
      tags.make,
      tags["com.android.manufacturer"],
      tags.company_name
    ),
    cameraModel: str(tags["com.apple.quicktime.model"], tags.model, tags["com.android.model"], tags.product_name),
    dateTaken: str(
      tags["com.apple.quicktime.creationdate"],
      tags.creation_time,
      tags.modification_date,
      tags.date
    ),
    megapixels: megapixelsFrom(width, height),
    dimensions: { width, height },
    duration: toNum(facts.duration),
    fps: toNum(Math.round(facts.fps * 1000) / 1000),
    videoCodec: codecLabel(facts.videoCodec),
    audioCodec: codecLabel(facts.audioCodec),
    bitrate: toNum(facts.bitrate)
  }
}
