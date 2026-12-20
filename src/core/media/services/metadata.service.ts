/* oxlint-disable typescript/no-explicit-any */
import ExifReader from "exifreader"
import mediaInfoFactory from "mediainfo.js"

import { coreConfig } from "../../ports/index.ts"
import { MAX_HEADER_BYTES } from "../constants/index.ts"
import { desc, getFileFormatInfo, megapixelsFrom, str, toNum } from "../helpers/index.ts"
import type { PhotoMetadata } from "../types/index.ts"

/**
 * Extract metadata from an image (EXIF) or video (mediainfo.js).
 *
 * `deep` controls the accurate-but-expensive RAW dimension pass: for RAW files,
 * EXIF only exposes the embedded thumbnail's size (e.g. 160×120 for a Nikon
 * NEF), so the platform decoder gives the true sensor dimensions. That spins up a wasm
 * worker, so the bulk folder scan calls with deep=false (it only needs capture
 * dates), and the on-demand pass for the viewed photo calls with deep=true.
 * @param file Image or video file to read.
 * @param deep Run the decoder pass for true RAW dimensions.
 * @returns The extracted metadata, with defaults if extraction fails.
 */
export const extractMetadata = async (file: File, deep = false): Promise<PhotoMetadata> => {
  const format = getFileFormatInfo(file.name)
  const isVideo = format?.category === "video"
  const defaultMetadata: PhotoMetadata = {
    fileSize: file.size,
    megapixels: 0,
    dimensions: { width: 0, height: 0 },
    isVideo
  }

  try {
    if (isVideo) {
      return await extractVideoMetadata(file, defaultMetadata)
    }
    const meta = await extractImageMetadata(file, defaultMetadata)

    // RAW: EXIF gave us the thumbnail's size — replace it with libraw's real
    // sensor dimensions when we're allowed to do the expensive pass.
    if (deep && format?.category === "raw") {
      const dims = await coreConfig().decoder?.rawDimensions(file)
      if (dims) {
        return {
          ...meta,
          dimensions: dims,
          megapixels: megapixelsFrom(dims.width, dims.height)
        }
      }
    }

    return meta
  } catch (err) {
    console.warn("Failed to extract metadata:", err)
    return defaultMetadata
  }
}

const extractImageMetadata = async (file: File, base: PhotoMetadata): Promise<PhotoMetadata> => {
  const slice = file.size > MAX_HEADER_BYTES ? file.slice(0, MAX_HEADER_BYTES) : file
  const arrayBuffer = await slice.arrayBuffer()
  const tags = await ExifReader.load(arrayBuffer, {
    async: true,
    expanded: true
  })

  // Cast to any: ExifReader's typings omit several real tag names
  // (PhotographicSensitivity, Lens, LensSpecification, ISOSpeed, ...).
  const exif = (tags.exif || {}) as any
  const imageInfo = (tags.file || {}) as any

  const width =
    toNum(imageInfo["Image Width"]?.value) ??
    toNum(exif.PixelXDimension?.value) ??
    toNum(exif.ImageWidth?.value) ??
    0
  const height =
    toNum(imageInfo["Image Height"]?.value) ??
    toNum(exif.PixelYDimension?.value) ??
    toNum(exif.ImageLength?.value) ??
    0

  const megapixels = megapixelsFrom(width, height)

  return {
    ...base,
    cameraMake: desc(exif.Make),
    cameraModel: desc(exif.Model),
    lens: desc(exif.LensModel, exif.Lens, exif.LensSpecification, exif.LensMake),
    iso:
      toNum(exif.ISOSpeedRatings?.value) ??
      toNum(exif.PhotographicSensitivity?.value) ??
      toNum(exif.ISOSpeed?.value),
    shutterSpeed: desc(exif.ExposureTime, exif.ShutterSpeedValue),
    aperture: desc(exif.FNumber, exif.ApertureValue, exif.MaxApertureValue),
    focalLength: desc(exif.FocalLength, exif.FocalLengthIn35mmFilm),
    dateTaken: desc(exif.DateTimeOriginal, exif.DateTimeDigitized, exif.DateTime),
    megapixels,
    dimensions: { width, height }
  }
}

const extractVideoMetadata = async (file: File, base: PhotoMetadata): Promise<PhotoMetadata> => {
  const mediainfo = await mediaInfoFactory()

  const getSize = () => file.size

  const readChunk = async (chunkSize: number, offset: number) => {
    return new Uint8Array(await file.slice(offset, offset + chunkSize).arrayBuffer())
  }

  const result = await mediainfo.analyzeData(getSize, readChunk)

  // Result structure: result.media.track[]
  // track[0] = General, track[1] = Video, track[2] = Audio, ...
  const tracks = (result as any)?.media?.track || []

  const generalTrack = tracks.find((t: any) => t["@type"] === "General")
  const videoTrack = tracks.find((t: any) => t["@type"] === "Video")
  const audioTrack = tracks.find((t: any) => t["@type"] === "Audio")

  // Phone-recorded videos store camera/date in QuickTime "extra" tags; the key
  // naming varies between mediainfo versions, so check both forms.
  const extra = generalTrack?.extra || {}
  const xtra = (...keys: string[]) => str(...keys.map(k => extra[k]))

  const width = toNum(videoTrack?.Width) ?? 0
  const height = toNum(videoTrack?.Height) ?? 0
  const megapixels = megapixelsFrom(width, height)

  // Duration is reported in seconds by mediainfo.js.
  const duration = toNum(generalTrack?.Duration) ?? toNum(videoTrack?.Duration)
  const fps = toNum(videoTrack?.FrameRate)
  const bitrate = toNum(generalTrack?.OverallBitRate) ?? toNum(videoTrack?.BitRate)

  const dateTaken = str(
    xtra("com.apple.quicktime.creationdate", "com_apple_quicktime_creationdate"),
    generalTrack?.Encoded_Date,
    generalTrack?.Recorded_Date,
    generalTrack?.Tagged_Date,
    generalTrack?.File_Modified_Date
  )

  return {
    ...base,
    cameraMake: str(
      xtra("com.apple.quicktime.make", "com_apple_quicktime_make"),
      generalTrack?.Encoded_Hardware_CompanyName
    ),
    cameraModel: str(
      xtra("com.apple.quicktime.model", "com_apple_quicktime_model"),
      generalTrack?.Model,
      generalTrack?.Encoded_Hardware_Name,
      generalTrack?.Encoded_Application,
      generalTrack?.Writing_Application
    ),
    dateTaken,
    megapixels,
    dimensions: { width, height },
    duration: duration && duration > 0 ? duration : undefined,
    fps,
    videoCodec: videoTrack?.Format || undefined,
    audioCodec: audioTrack?.Format || undefined,
    bitrate
  }
}
