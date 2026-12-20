import { useTranslation } from "react-i18next"
import { Star } from "lucide-react"

import { CatalogMarks } from "@/shared/components/ui/catalog-marks"
import { SegmentedControl } from "@/shared/components/ui/segmented-control"
import { SwatchPicker } from "@/shared/components/ui/swatch-picker"
import { PanelSection } from "@/shared/components/ui/panel-section"
import { LABEL_KEYS } from "@/shared/lib/label-keys"
import { LABEL_COLORS } from "../../constants"
import { labelAction } from "../../helpers"
import { FLAGS } from "./constants"
import type { CatalogPanelProps } from "./types"

/**
 * The catalog group of design-system/components/MetadataPanel, which NATA shows as its own section in the left
 * work panel under the sort folders (marks are given while sorting): Rating, Label, Flag, stacked.
 */
export const CatalogPanel = ({ marks, writable, onAction }: CatalogPanelProps) => {
  const { t } = useTranslation()

  return (
    <PanelSection icon={<Star />} title={t("info.groupCatalog")}>
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-1 text-[13px] leading-[18px]">
          <span className="text-muted-foreground">{t("catalog.fieldRating")}</span>
          <CatalogMarks
            rating={marks.rating}
            onRating={value => onAction({ kind: "rating", value })}
            disabled={!writable}
          />
        </div>
        <div className="flex flex-col gap-1 text-[13px] leading-[18px]">
          <span className="text-muted-foreground">{t("catalog.fieldLabel")}</span>
          <SwatchPicker
            label={t("catalog.label")}
            none
            custom
            disabled={!writable}
            value={marks.colorLabel ?? null}
            colors={LABEL_COLORS.map(c => ({
              value: c,
              name: t(`catalog.color.${c}`),
              color: `var(--label-${c})`,
              kbd: LABEL_KEYS[c]
            }))}
            onChange={value => {
              const action = labelAction(marks.colorLabel, value)
              if (action) onAction(action)
            }}
          />
        </div>
        {/* A container: in the 240 px left panel the flag options are icon-only, so the three icons fit; wider, the words show too. */}
        <div className="@container flex flex-col gap-1 text-[13px] leading-[18px]">
          <span className="text-muted-foreground">{t("catalog.fieldFlag")}</span>
          <SegmentedControl
            label={t("catalog.fieldFlag")}
            value={marks.flag ?? "none"}
            disabled={!writable}
            className="w-full"
            itemClassName="flex-auto gap-1 px-1"
            onValueChange={value => {
              const current = marks.flag ?? "none"
              if (value === current) return
              // The action toggles, so "None" repeats the current flag to clear it.
              onAction({ kind: "flag", value: value === "none" ? (current as "pick" | "reject") : value })
            }}
            options={FLAGS.map(({ value, Icon, name, kbd }) => ({
              value,
              tooltip: { label: t(name), kbd },
              // The icon always shows; the word only where there is room (the 240 px panel is icon-only), and is
              // always the option's accessible name.
              label: (
                <span className="inline-flex items-center gap-1">
                  <Icon aria-hidden className="size-4 shrink-0" />
                  <span className="@max-[220px]:sr-only">{t(name)}</span>
                </span>
              )
            }))}
          />
        </div>
      </div>
    </PanelSection>
  )
}
