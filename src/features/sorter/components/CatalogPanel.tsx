import { useTranslation } from "react-i18next"
import { Star } from "lucide-react"

import { CatalogMarks } from "@/shared/components/ui/catalog-marks"
import { FlagCheckIcon, FlagOutlineIcon, FlagXIcon } from "@/shared/components/ui/flag-icons"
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

/** Picked, No flag, Rejected: left to right, with the same icons everywhere. */
const FLAGS = [
  { value: "pick", Icon: FlagCheckIcon, name: "catalog.pick" },
  { value: "none", Icon: FlagOutlineIcon, name: "catalog.flagNone" },
  { value: "reject", Icon: FlagXIcon, name: "catalog.reject" }
] as const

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
            options={FLAGS.map(({ value, Icon, name }) => ({
              value,
              // The icon always shows; the word only where there is room (the 240 px panel is icon-only), and is
              // always the option's accessible name.
              label: (
                <span title={t(name)} className="inline-flex items-center gap-1">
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
