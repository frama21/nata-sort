import { useTranslation } from "react-i18next"
import { Flag, FlagOff, Star, X } from "lucide-react"

import { CatalogMarks } from "@/shared/components/ui/catalog-marks"
import { SegmentedControl } from "@/shared/components/ui/segmented-control"
import { SwatchPicker } from "@/shared/components/ui/swatch-picker"
import { PanelSection } from "@/shared/components/ui/panel-section"
import { type CatalogAction, type LabelColor, type Marks } from "@/core/project"

/** Shift + 6..9 set red, yellow, green and blue (Katalog shortcuts; purple has no key). */
const LABEL_KEYS: Partial<Record<LabelColor, string>> = {
  red: "Shift 6",
  yellow: "Shift 7",
  green: "Shift 8",
  blue: "Shift 9"
}

interface CatalogPanelProps {
  /** Rating, label and flag of the photo being viewed, from the shared catalog. */
  marks: Marks
  /** False while the shared catalog is read-only or damaged: the controls are disabled. */
  writable: boolean
  onAction: (action: CatalogAction) => void
}

const LABEL_COLORS: LabelColor[] = ["red", "yellow", "green", "blue", "purple"]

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
              // "No color" clears it; the current color again does nothing (a custom hex is committed more than once).
              if (value === null) {
                if (marks.colorLabel) onAction({ kind: "label", value: marks.colorLabel })
              } else if (value !== marks.colorLabel) onAction({ kind: "label", value: value as LabelColor })
            }}
          />
        </div>
        {/* A container: in the 240 px left panel the flag icons give way so "Tidak ada / Dipilih / Ditolak" fit. */}
        <div className="@container flex flex-col gap-1 text-[13px] leading-[18px]">
          <span className="text-muted-foreground">{t("catalog.fieldFlag")}</span>
          <SegmentedControl
            label={t("catalog.fieldFlag")}
            value={marks.flag ?? "none"}
            disabled={!writable}
            className="w-full"
            itemClassName="flex-auto gap-1 px-1 [&_svg]:shrink-0 @max-[220px]:[&_svg]:hidden"
            onValueChange={value => {
              const current = marks.flag ?? "none"
              if (value === current) return
              // The action toggles, so "None" repeats the current flag to clear it.
              onAction({ kind: "flag", value: value === "none" ? (current as "pick" | "reject") : value })
            }}
            options={[
              {
                value: "none",
                label: (
                  <>
                    <FlagOff aria-hidden className="size-4" />
                    {t("catalog.flagNone")}
                  </>
                )
              },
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
      </div>
    </PanelSection>
  )
}
