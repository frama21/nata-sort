// What only a browser can decode (RAW, HEIC, TIFF, JPEG 2000, a video frame), handed to the engine as its `DecoderPort`.
import { getFileFormatInfo } from "@/core/media"
import type { DecoderPort } from "@/core/ports"
import { decodeImage, imageDimensions, imageThumbnail } from "./image-decoder"
import { decodeRawImage, decodeRawThumbnail, getRawDimensions } from "./raw-decoder"
import { videoInfo } from "./video-info"
import { createVideoPlayer } from "./video-player"
import { videoThumbnail } from "./video-thumbnail"

// A video has a thumbnail, facts and a player; it must not reach the RAW decoder, which would read all of it looking for a JPEG.
export const browserDecoder: DecoderPort = {
  videoInfo,
  openVideo: createVideoPlayer,
  rawDimensions: async file => {
    const format = getFileFormatInfo(file.name)
    if (format?.category === "video") return null
    return format?.decoder ? imageDimensions(file, format.decoder) : getRawDimensions(file)
  },
  decodeRaw: async (file, opts) => {
    const format = getFileFormatInfo(file.name)
    if (format?.category === "video") return null
    return format?.decoder ? decodeImage(file, format.decoder, opts) : decodeRawImage(file, opts)
  },
  rawThumbnail: async file => {
    const format = getFileFormatInfo(file.name)
    if (format?.category === "video") return videoThumbnail(file)
    return format?.decoder ? imageThumbnail(file, format.decoder) : decodeRawThumbnail(file)
  }
}
