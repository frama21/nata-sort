import { Star } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SwatchPicker } from "@/shared/components/ui/swatch-picker"
import { cn } from "@/shared/lib/utils"
import { type CatalogAction, type LabelColor, type Marks, type Rating } from "@/core/catalog"
import { FlagCheckIcon, FlagOutlineIcon, FlagXIcon } from "@/shared/components/ui/flag-icons"
import { FilterSummary } from "./FilterBar"
import { LABEL_KEYS } from "@/shared/lib/label-keys"
import { Group, IconButton } from "@/shared/components/ui/icon-group"

const LABEL_COLORS: LabelColor[] = ["red", "yellow", "green", "blue", "purple"]

/**
 * The marks of the photo in view as rows of icons you tap, for the phone's single view (there is no catalog panel
 * beside the photo there): the rating's five stars, the label's circles and a custom cell, and Picked and Rejected.
 * Tapping what is on clears it. While a filter narrows the view, its count and a Reset show at the end.
 * @param props The component props.
 * @param props.marks Rating, label and flag of the photo in view.
 * @param props.writable False while the shared catalog is read-only or damaged: the controls are disabled.
 * @param props.onAction Called with the action to apply (a repeat of the current value clears it).
 * @param props.shown How many photos are in view (optional, with `total` and `onReset`).
 * @param props.total How many photos the folder has.
 * @param props.onReset Called by Reset; shown only while `shown` differs from `total`.
 * @param props.className Extra classes for the row.
 * @returns The marks row.
 */
export const MarksBar = ({
  marks,
  writable,
  onAction,
  shown,
  total,
  onReset,
  className
}: {
  marks: Marks
  writable: boolean
  onAction: (action: CatalogAction) => void
  /** With `total` and `onReset`: while fewer photos are in view than the folder has, the count and Reset show at the end. */
  shown?: number
  total?: number
  onReset?: () => void
  className?: string
}) => {
  const { t } = useTranslation()
  const off = !writable && "pointer-events-none opacity-45"
  return (
    <div
      role="toolbar"
      aria-label={t("info.groupCatalog")}
      data-slot="marks-bar"
      className={cn("flex min-h-10 shrink-0 flex-wrap items-center justify-center gap-2", className)}
    >
      <Group name={t("catalog.fieldRating")} role="radiogroup" className={cn(off)}>
        {[1, 2, 3, 4, 5].map(n => (
          <IconButton
            key={n}
            radio
            on={marks.rating === n}
            name={t(n === 1 ? "catalog.starsOne" : "catalog.stars", { count: n })}
            kbd={`Shift ${n}`}
            onClick={() => onAction({ kind: "rating", value: n as Rating })}
          >
            <Star aria-hidden className={cn("size-3.5", n <= marks.rating && "fill-current")} />
          </IconButton>
        ))}
      </Group>

      {/* Picked, No flag, Rejected: the same icons, names and order as the filter and the catalog panel. */}
      <Group name={t("catalog.fieldFlag")} role="radiogroup" className={cn(off)}>
        <IconButton
          radio
          on={marks.flag === "pick"}
          name={t("catalog.pick")}
          kbd="P"
          onClick={() => onAction({ kind: "flag", value: "pick" })}
        >
          <FlagCheckIcon aria-hidden className="size-3.5" />
        </IconButton>
        <IconButton
          radio
          on={marks.flag === null}
          name={t("catalog.flagNone")}
          onClick={() => marks.flag && onAction({ kind: "flag", value: marks.flag })}
        >
          <FlagOutlineIcon aria-hidden className="size-3.5" />
        </IconButton>
        <IconButton
          radio
          on={marks.flag === "reject"}
          name={t("catalog.reject")}
          kbd="X"
          onClick={() => onAction({ kind: "flag", value: "reject" })}
        >
          <FlagXIcon aria-hidden className="size-3.5" />
        </IconButton>
      </Group>

      <Group name={t("catalog.fieldLabel")} role="group" className={cn(off)}>
        <SwatchPicker
          label={t("catalog.label")}
          none
          custom
          compact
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
      </Group>

      {shown !== undefined && total !== undefined && onReset && shown !== total && (
        <FilterSummary filtering shown={shown} total={total} onReset={onReset} />
      )}
    </div>
  )
}
