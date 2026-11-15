import { useTranslation } from "react-i18next"
import { Image, Video } from "lucide-react"

import { Card, CardContent } from "@/shared/components/ui/card"
import { PanelHeader } from "@/shared/components/ui/panel-header"
import i18n from "@/shared/i18n"

import type { PhotoFile } from "../types/sorter.types"
import { formatFileSize, formatDate, formatDuration, formatBitrate, formatTimestamp } from "@/features/media"

interface MetadataPanelProps {
  photo: PhotoFile | null
}

// Combine make + model without the common "NIKON CORPORATION NIKON D750" repeat.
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

interface Row {
  label: string
  value: string
  /** Shows a pulsing bar instead of the value while an async pass (RAW dimensions) is resolving. */
  pending?: boolean
}

interface Group {
  title: string
  rows: Row[]
}

/**
 * The file info (design-system/components/MetadataPanel): groups with a medium-weight title, then rows of
 * a key and a tabular value, ruled lines are not used. An empty value reads "None", not a dash. NATA has no
 * catalog (rating, label, flag), so that group is not shown.
 */
export const MetadataPanel = ({ photo }: MetadataPanelProps) => {
  const { t } = useTranslation()

  if (!photo) {
    return (
      <Card size="sm" className="w-full">
        <CardContent>
          <p className="text-muted-foreground text-sm text-center py-4">{t("info.selectPrompt")}</p>
        </CardContent>
      </Card>
    )
  }

  const { metadata } = photo
  const isVideo = metadata.isVideo
  const none = t("info.none")

  // Capture date when available, otherwise the file's modified date.
  const captureDate = formatDate(metadata.dateTaken)
  const dateLabel = captureDate !== "-" ? captureDate : formatTimestamp(photo.file?.lastModified)

  // RAW dimensions are resolved by a deferred pass; until then a RAW photo reports 0.
  const dimsPending = photo.format.category === "raw" && metadata.dimensions.width === 0
  const dims =
    metadata.dimensions.width === 0 ? "" : `${metadata.dimensions.width} × ${metadata.dimensions.height}`
  const exposure = [metadata.shutterSpeed, metadata.aperture, metadata.iso ? `ISO ${metadata.iso}` : ""]
    .filter(Boolean)
    .join(", ")

  const groups: Group[] = [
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
              { label: t("info.exposure"), value: exposure },
              { label: t("info.focalLength"), value: String(metadata.focalLength || "") }
            ])
      ]
    }
  ]

  return (
    <Card size="sm" className="w-full">
      <PanelHeader
        icon={isVideo ? <Video /> : <Image />}
        title={isVideo ? t("info.titleVideo") : t("info.titlePhoto")}
        subtitle={photo.name}
      />

      <CardContent className="flex flex-col gap-4">
        {groups.map(g => (
          <section key={g.title} aria-label={g.title} className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">{g.title}</h3>
            {g.rows.map(r => (
              <div key={r.label} className="grid grid-cols-[76px_minmax(0,1fr)] gap-2 text-[13px] leading-[18px]">
                <span className="text-muted-foreground">{r.label}</span>
                {r.pending ? (
                  <span className="skeleton h-4 w-16" role="status" aria-label={i18n.t("info.calculating")} />
                ) : (
                  <span className="break-words tabular-nums">{r.value || none}</span>
                )}
              </div>
            ))}
          </section>
        ))}
      </CardContent>
    </Card>
  )
}
