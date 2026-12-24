/* oxlint-disable typescript/no-explicit-any */
import ExifReader from "exifreader"

import { coreConfig } from "../../ports/index.ts"
import { MAX_HEADER_BYTES } from "../constants/index.ts"
import { desc, getFileFormatInfo, megapixelsFrom, needsDecoder, toNum, videoMetadata } from "../helpers/index.ts"
import type { PhotoMetadata } from "../types/index.ts"

/**
 * Extract metadata from an image (EXIF) or video (the platform reads its headers).
 *
 * `deep` controls the accurate-but-expensive dimension pass of the platform decoder. For RAW files,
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
      const facts = await coreConfig().decoder?.videoInfo?.(file)
      return facts ? videoMetadata(facts, defaultMetadata) : defaultMetadata
    }
    // A file EXIF cannot read (CRW, a bare JPEG 2000 codestream) still gets its size from the decoder.
    const meta = await extractImageMetadata(file, defaultMetadata).catch(err => {
      console.warn("Failed to read EXIF:", err)
      return defaultMetadata
    })

    // A RAW's EXIF size is often its thumbnail's: the quick pass reports none, so the accurate one still runs.
    if (!deep && format?.category === "raw") return { ...meta, dimensions: { width: 0, height: 0 }, megapixels: 0 }

    // The expensive pass, when allowed. A RAW's EXIF size is the thumbnail's, so the decoder always answers for it;
    // for the other decoded formats it is asked only when EXIF has no size.
    if (deep && format && needsDecoder(format) && (format.category === "raw" || !meta.dimensions.width)) {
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
