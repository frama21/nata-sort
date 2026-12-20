import i18n from "i18next"
import { Image, Video } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PanelSection } from "@/shared/components/ui/panel-section"

import { buildMetadataGroups } from "./helpers"
import type { MetadataPanelProps } from "./types"

/**
 * The file info (design-system/components/MetadataPanel): groups with a medium-weight title, then rows of
 * a key and a tabular value, ruled lines are not used. An empty value reads "None", not a dash. NATA's catalog
 * group lives in the left panel instead (CatalogPanel).
 * @returns The info section.
 */
export const MetadataPanel = ({ photo }: MetadataPanelProps) => {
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

  const isVideo = photo.metadata.isVideo
  const none = t("info.none")
  const groups = buildMetadataGroups(photo, t)

  return (
    <PanelSection
      icon={isVideo ? <Video /> : <Image />}
      title={isVideo ? t("info.titleVideo") : t("info.titlePhoto")}
      subtitle={photo.name}
    >
      <div className="flex flex-col gap-4">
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
