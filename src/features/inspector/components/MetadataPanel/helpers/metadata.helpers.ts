import type { TFunction } from "i18next"

import { needsDecoder } from "@/core/media"
import type { PhotoFile } from "@/core/project"
import { formatBitrate, formatDate, formatDuration, formatFileSize, formatTimestamp } from "@/features/media"

import type { MetadataGroup } from "../types"

/**
 * Combine make + model without the common "NIKON CORPORATION NIKON D750" repeat.
 * @param make The camera make.
 * @param model The camera model.
 * @returns The camera name, or an empty string when neither is known.
 */
const formatCamera = (make?: string, model?: string): string => {
  const mk = make?.trim()
  const md = model?.trim()
  if (mk && md) {
    const firstWord = mk.split(/\s+/)[0].toLowerCase()
    if (md.toLowerCase().startsWith(firstWord)) return md
    return `${mk} ${md}`
  }
  return mk || md || ""
}

/**
 * The File and Camera groups of rows the panel shows for a photo or video.
 * @param photo The photo whose facts are listed.
 * @param t The translate function.
 * @returns The two groups, with empty values left as empty strings (the panel shows "None").
 */
export const buildMetadataGroups = (photo: PhotoFile, t: TFunction): MetadataGroup[] => {
  const { metadata } = photo
  const isVideo = metadata.isVideo

  // Capture date when available, otherwise the file's modified date.
  const captureDate = formatDate(metadata.dateTaken)
  const dateLabel = captureDate !== "-" ? captureDate : formatTimestamp(photo.file?.lastModified)

  // The decoder resolves dimensions in a deferred pass; until then such a file reports 0.
  const dimsPending = needsDecoder(photo.format) && metadata.dimensions.width === 0
  const dims =
    metadata.dimensions.width === 0 ? "" : `${metadata.dimensions.width} × ${metadata.dimensions.height}`
  return [
    {
      title: t("info.groupFile"),
      rows: [
        { label: t("info.size"), value: formatFileSize(metadata.fileSize) },
        { label: t("info.dimensions"), value: dims, pending: dimsPending },
        {
          label: t("info.megapixel"),
          value: metadata.megapixels === 0 ? "" : `${metadata.megapixels} MP`,
          pending: dimsPending
        },
        { label: t("info.date"), value: dateLabel },
        ...(isVideo
          ? [
              { label: t("info.duration"), value: formatDuration(metadata.duration) },
              { label: t("info.bitrate"), value: formatBitrate(metadata.bitrate) }
            ]
          : [])
      ]
    },
    {
      title: t("info.groupCamera"),
      rows: [
        { label: t("info.camera"), value: formatCamera(metadata.cameraMake, metadata.cameraModel) },
        ...(isVideo
          ? [
              { label: t("info.fps"), value: String(metadata.fps || "") },
              { label: t("info.videoCodec"), value: metadata.videoCodec || "" },
              { label: t("info.audioCodec"), value: metadata.audioCodec || "" }
            ]
          : [
              { label: t("info.lens"), value: metadata.lens || "" },
              { label: t("info.iso"), value: String(metadata.iso || "") },
              { label: t("info.shutter"), value: metadata.shutterSpeed || "" },
              { label: t("info.aperture"), value: metadata.aperture || "" },
              { label: t("info.focalLength"), value: String(metadata.focalLength || "") }
            ])
      ]
    }
  ]
}
