import { useTranslation } from "react-i18next"
import { Flag, Image, Video, X } from "lucide-react"

import { CatalogMarks } from "@/shared/components/ui/catalog-marks"
import { SegmentedControl } from "@/shared/components/ui/segmented-control"
import { SwatchPicker } from "@/shared/components/ui/swatch-picker"
import { PanelSection } from "@/shared/components/ui/panel-section"
import type { LabelColor } from "@/shared/lib/catalog"
import i18n from "@/shared/i18n"

import type { PhotoFile } from "../types/sorter.types"
import type { CatalogAction, Marks } from "../utils/catalog-marks.utils"
import { formatFileSize, formatDate, formatDuration, formatBitrate, formatTimestamp } from "@/features/media"

interface MetadataPanelProps {
  photo: PhotoFile | null
  /** Rating, label and flag of the photo from the shared catalog. */
  marks?: Marks
  /** False while the shared catalog is read-only or damaged: the controls are disabled. */
  catalogWritable?: boolean
  onCatalogAction: (action: CatalogAction) => void
}

const LABEL_COLORS: LabelColor[] = ["red", "yellow", "green", "blue", "purple"]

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
 * a key and a tabular value, ruled lines are not used. An empty value reads "None", not a dash. The catalog
 * (rating, label, flag) comes first.
 */
export const MetadataPanel = ({ photo, marks, catalogWritable = true, onCatalogAction }: MetadataPanelProps) => {
  const { t } = useTranslation()

  if (!photo) {
    return (
      <PanelSection icon={<Image />} title={t("info.titlePhoto")}>
        <p className="py-3 text-center text-[13px] leading-[18px] text-muted-foreground">
          {t("info.selectPrompt")}
        </p>
      </PanelSection>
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
              { label: t("info.iso"), value: String(metadata.iso || "") },
              { label: t("info.shutter"), value: metadata.shutterSpeed || "" },
              { label: t("info.aperture"), value: metadata.aperture || "" },
              { label: t("info.focalLength"), value: String(metadata.focalLength || "") }
            ])
      ]
    }
  ]

  return (
    <PanelSection
      icon={isVideo ? <Video /> : <Image />}
      title={isVideo ? t("info.titleVideo") : t("info.titlePhoto")}
      subtitle={photo.name}
    >
      <div className="flex flex-col gap-4">
        <section aria-label={t("info.groupCatalog")} className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("info.groupCatalog")}</h3>
          <div className="flex flex-col gap-1 text-[13px] leading-[18px]">
            <span className="text-muted-foreground">{t("catalog.fieldRating")}</span>
            <CatalogMarks
              rating={marks?.rating}
              onRating={value => onCatalogAction({ kind: "rating", value })}
              disabled={!catalogWritable}
            />
          </div>
          <div className="flex flex-col gap-1 text-[13px] leading-[18px]">
            <span className="text-muted-foreground">{t("catalog.fieldLabel")}</span>
            <SwatchPicker
              label={t("catalog.label")}
              none
              disabled={!catalogWritable}
              value={marks?.colorLabel ?? null}
              colors={LABEL_COLORS.map(c => ({
                value: c,
                name: t(`catalog.color.${c}`),
                color: `var(--label-${c})`
              }))}
              onChange={value => {
                // Choosing the current color again, or "No color", clears it.
                if (value === null) {
                  if (marks?.colorLabel) onCatalogAction({ kind: "label", value: marks.colorLabel })
                } else if (value !== marks?.colorLabel)
                  onCatalogAction({ kind: "label", value: value as LabelColor })
              }}
            />
          </div>
          <div className="flex flex-col gap-1 text-[13px] leading-[18px]">
            <span className="text-muted-foreground">{t("catalog.fieldFlag")}</span>
            <SegmentedControl
              label={t("catalog.fieldFlag")}
              value={marks?.flag ?? "none"}
              disabled={!catalogWritable}
              className="w-full"
              itemClassName="min-w-0 flex-1 gap-1 px-1"
              onValueChange={value => {
                const current = marks?.flag ?? "none"
                if (value === current) return
                // The action toggles, so "None" repeats the current flag to clear it.
                onCatalogAction({ kind: "flag", value: value === "none" ? (current as "pick" | "reject") : value })
              }}
              options={[
                { value: "none", label: t("catalog.flagNone") },
                {
                  value: "pick",
                  label: (
                    <>
                      <Flag aria-hidden className="size-4" />
                      {t("catalog.pick")}
                    </>
                  )
                },
                {
                  value: "reject",
                  label: (
                    <>
                      <X aria-hidden className="size-4" />
                      {t("catalog.reject")}
                    </>
                  )
                }
              ]}
            />
          </div>
        </section>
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
      </div>
    </PanelSection>
  )
}
