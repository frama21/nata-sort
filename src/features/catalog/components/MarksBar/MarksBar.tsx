import { Star } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SwatchPicker } from "@/shared/components/ui/swatch-picker"
import { cn } from "@/shared/lib/utils"
import { FlagCheckIcon, FlagOutlineIcon, FlagXIcon } from "@/shared/components/ui/flag-icons"
import { LABEL_KEYS } from "@/shared/lib/label-keys"
import { Group, IconButton } from "@/shared/components/ui/icon-group"
import { LABEL_COLORS, RATINGS } from "../../constants"
import { labelAction } from "../../helpers"
import { FilterSummary } from "../FilterSummary"
import type { MarksBarProps } from "./types"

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
export const MarksBar = ({ marks, writable, onAction, shown, total, onReset, className }: MarksBarProps) => {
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
        {RATINGS.map(n => (
          <IconButton
            key={n}
            radio
            on={marks.rating === n}
            name={t(n === 1 ? "catalog.starsOne" : "catalog.stars", { count: n })}
            kbd={`Shift ${n}`}
            onClick={() => onAction({ kind: "rating", value: n })}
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
            const action = labelAction(marks.colorLabel, value)
            if (action) onAction(action)
          }}
        />
      </Group>

      {shown !== undefined && total !== undefined && onReset && shown !== total && (
        <FilterSummary filtering shown={shown} total={total} onReset={onReset} />
      )}
    </div>
  )
}
