import { Popover } from "@base-ui/react/popover"
import { ChevronDown, Star } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { SwatchRadio } from "@/shared/components/ui/swatch-radio"
import type { Rating } from "@/core/project"
import { cn } from "@/shared/lib/utils"
import { FlagCheckIcon, FlagOutlineIcon, FlagXIcon } from "@/shared/components/ui/flag-icons"
import { Group, IconButton } from "./IconGroup"

import { FILTER_LABELS, NO_FILTER, isFiltering, type CatalogFilter } from "@/core/session"

// design-system/components/FilterBar ("Isi dan perilaku (NATA grid dan filmstrip)"): Rating, Label and Flag are rows of
// icons you tap directly, "Unsorted" is a chip; at the right the result count and, while a filter is on, a text "Reset".
// `compact` (the phone) folds all of them behind one "Filter" dropdown button, so the grid keeps its height.

const CHIP =
  "focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 text-[13px] whitespace-nowrap transition-colors duration-(--dur-fast) ease-(--ease-out) pointer-coarse:h-10"
const chipTone = (on: boolean) =>
  on ? "border-(--accent-strong) bg-accent-soft text-foreground" : "border-border bg-surface text-muted-foreground"

/**
 * The filter row above the grid and the filmstrip. It only narrows the view, so a count of what is in view always
 * shows at the right.
 * @param props The component props.
 * @param props.filter The filter now.
 * @param props.onChange Called with the new filter.
 * @param props.shown How many photos are in view.
 * @param props.total How many photos the folder has.
 * @param props.compact One "Filter" dropdown button holding every filter (the phone), not the rows of icons.
 * @param props.className Extra classes for the row.
 * @returns The toolbar.
 */
export const FilterBar = ({
  filter,
  onChange,
  shown,
  total,
  compact = false,
  className
}: {
  filter: CatalogFilter
  onChange: (filter: CatalogFilter) => void
  shown: number
  total: number
  compact?: boolean
  className?: string
}) => {
  const { t } = useTranslation()
  const filtering = isFiltering(filter)
  const set = (patch: Partial<CatalogFilter>) => onChange({ ...filter, ...patch })
  const flagName = t("catalog.fieldFlag")
  const flagLabel = {
    all: t("filter.all"),
    pick: t("catalog.pick"),
    reject: t("catalog.reject"),
    none: t("catalog.flagNone")
  }
  const controls = (
    <>
      {/* At least n stars: tap star n to filter, the same star again to clear. */}
      <Group name={t("catalog.fieldRating")} role="radiogroup">
        {[1, 2, 3, 4, 5].map(n => (
          <IconButton
            key={n}
            radio
            on={filter.rating === n}
            name={t(n === 5 ? "filter.ratingExact" : "filter.ratingAtLeast", { count: n })}
            onClick={() => set({ rating: (filter.rating === n ? 0 : n) as Rating })}
          >
            <Star aria-hidden className={cn("size-3.5", n <= filter.rating && "fill-current")} />
          </IconButton>
        ))}
      </Group>

      {/* One of Picked, No flag, Rejected (left to right, as in the catalog panel); the active one again shows all. */}
      <Group name={flagName} role="radiogroup">
        {(
          [
            ["pick", FlagCheckIcon],
            ["none", FlagOutlineIcon],
            ["reject", FlagXIcon]
          ] as const
        ).map(([value, Icon]) => (
          <IconButton
            key={value}
            radio
            on={filter.flag === value}
            name={flagLabel[value]}
            onClick={() => set({ flag: filter.flag === value ? "all" : value })}
          >
            <Icon aria-hidden className="size-3.5" />
          </IconButton>
        ))}
      </Group>

      {/* Several colours can be on at once: each circle toggles. */}
      <Group name={t("catalog.fieldLabel")} role="group">
        {FILTER_LABELS.map(l => {
          const on = filter.labels.includes(l)
          return (
            <SwatchRadio
              key={l}
              size="sm"
              selected={on}
              aria-label={t(`catalog.color.${l}`)}
              onClick={() => set({ labels: on ? filter.labels.filter(x => x !== l) : [...filter.labels, l] })}
              custom={l === "custom"}
              style={l === "custom" ? undefined : { background: `var(--label-${l})` }}
            />
          )
        })}
      </Group>

      <button
        type="button"
        aria-pressed={filter.unsorted}
        onClick={() => set({ unsorted: !filter.unsorted })}
        className={cn(CHIP, chipTone(filter.unsorted))}
      >
        {t("filter.unsorted")}
      </button>
    </>
  )
  // How many of the four filters are on: shown at the dropdown button, so a closed menu still says it narrows the view.
  const active = [filter.rating > 0, filter.flag !== "all", filter.labels.length > 0, filter.unsorted].filter(
    Boolean
  ).length
  return (
    <div
      role="toolbar"
      aria-label={t("filter.aria")}
      data-slot="filter-bar"
      className={cn("flex min-h-10 shrink-0 flex-wrap items-center gap-2", className)}
    >
      {compact ? (
        <Popover.Root>
          <Popover.Trigger aria-label={t("filter.aria")} className={cn(CHIP, chipTone(active > 0))}>
            {t("filter.aria")}
            {active > 0 && <span className="tabular-nums">{active}</span>}
            <ChevronDown aria-hidden className="size-3.5" />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              side="bottom"
              align="start"
              sideOffset={4}
              collisionPadding={8}
              className="z-(--z-popover)"
            >
              <Popover.Popup
                data-slot="filter-popover"
                aria-label={t("filter.aria")}
                className="flex origin-(--transform-origin) flex-col items-stretch gap-2 rounded-lg border border-border bg-surface-raised p-2 text-foreground shadow-e1 transition-[opacity,scale] duration-(--dur-base) ease-(--ease-out) outline-none data-ending-style:scale-[calc(1-0.05*var(--motion))] data-ending-style:opacity-0 data-starting-style:scale-[calc(1-0.05*var(--motion))] data-starting-style:opacity-0 [&>*]:self-start"
              >
                {controls}
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ) : (
        controls
      )}

      <FilterSummary filtering={filtering} shown={shown} total={total} onReset={() => onChange(NO_FILTER)} />
    </div>
  )
}

/**
 * The result count and, while a filter narrows the view, a text "Reset". On a phone the count shows only while a
 * filter is on, so the chips keep two lines.
 * @param props The component props.
 * @param props.filtering Whether a filter is on.
 * @param props.shown How many photos are in view.
 * @param props.total How many photos the folder has.
 * @param props.onReset Called by Reset.
 * @returns The summary, at the right of its row.
 */
export const FilterSummary = ({
  filtering,
  shown,
  total,
  onReset
}: {
  filtering: boolean
  shown: number
  total: number
  onReset: () => void
}) => {
  const { t } = useTranslation()
  return (
    <span className={cn("ml-auto flex shrink-0 items-center gap-2 pl-2", !filtering && "max-[719px]:hidden")}>
      <span
        className={cn("text-xs text-muted-foreground tabular-nums", !filtering && "max-[719px]:hidden")}
        aria-live="polite"
      >
        {t("filter.count", { shown, total })}
      </span>
      {filtering && (
        <Button variant="text" size="small" onClick={onReset}>
          {t("filter.reset")}
        </Button>
      )}
    </span>
  )
}
