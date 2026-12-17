import { type ReactNode } from "react"
import { Menu } from "@base-ui/react/menu"
import { Popover } from "@base-ui/react/popover"
import { Check } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { SwatchRadio } from "@/shared/components/ui/swatch-radio"
import type { Rating } from "@/core/project"
import { cn } from "@/shared/lib/utils"

import { FILTER_LABELS, NO_FILTER, isFiltering, type CatalogFilter } from "@/core/session"

// design-system/components/FilterBar ("Isi dan perilaku (NATA grid dan filmstrip)"): one 40 px row of 28 px chips
// 8 px apart, scrolling sideways on a phone without a scrollbar. Rating, Label and Flag open a menu, "Unsorted" is a
// toggle; at the right the result count and, while a chip is on, a text "Reset".

const CHIP =
  "focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 text-[13px] whitespace-nowrap transition-colors duration-(--dur-fast) ease-(--ease-out) pointer-coarse:h-11"
const chipTone = (on: boolean) =>
  on ? "border-(--accent-strong) bg-accent-soft text-foreground" : "border-border bg-surface text-muted-foreground"

const POPUP =
  "origin-(--transform-origin) rounded-lg border border-border bg-surface-raised p-1 text-foreground shadow-e1 transition-[opacity,scale] duration-(--dur-base) ease-(--ease-out) outline-none data-ending-style:scale-[calc(1-0.05*var(--motion))] data-ending-style:opacity-0 data-starting-style:scale-[calc(1-0.05*var(--motion))] data-starting-style:opacity-0"

/** A chip that opens a menu of one choice among `options`. */
const ChoiceChip = ({
  name,
  active,
  shown,
  value,
  options,
  onChange
}: {
  /** The chip's name, also the menu's. */
  name: string
  active: boolean
  /** What the chip shows (the name until a choice is made). */
  shown: ReactNode
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}) => (
  <Menu.Root>
    <Menu.Trigger aria-label={name} aria-pressed={active} className={cn(CHIP, chipTone(active))}>
      {shown}
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner side="bottom" align="start" sideOffset={4} collisionPadding={8} className="z-(--z-popover)">
        <Menu.Popup aria-label={name} className={cn(POPUP, "min-w-36")}>
          <Menu.RadioGroup value={value} onValueChange={v => onChange(String(v))}>
            {options.map(o => (
              <Menu.RadioItem
                key={o.value}
                value={o.value}
                closeOnClick
                className="flex h-8 cursor-default items-center gap-2 rounded-md px-2 text-sm outline-none select-none data-highlighted:bg-surface-hover pointer-coarse:h-11"
              >
                <span className="flex-1">{o.label}</span>
                <Menu.RadioItemIndicator>
                  <Check aria-hidden className="size-4" />
                </Menu.RadioItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
)

/**
 * The filter row above the grid and the filmstrip. It only narrows the view, so a count of what is in view always
 * shows at the right.
 * @param props The component props.
 * @param props.filter The filter now.
 * @param props.onChange Called with the new filter.
 * @param props.shown How many photos are in view.
 * @param props.total How many photos the folder has.
 * @param props.className Extra classes for the row.
 * @returns The toolbar.
 */
export const FilterBar = ({
  filter,
  onChange,
  shown,
  total,
  className
}: {
  filter: CatalogFilter
  onChange: (filter: CatalogFilter) => void
  shown: number
  total: number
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
    none: t("filter.flagNone")
  }
  return (
    <div
      role="toolbar"
      aria-label={t("filter.aria")}
      data-slot="filter-bar"
      className={cn(
        "flex min-h-10 shrink-0 items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className
      )}
    >
      <ChoiceChip
        name={t("catalog.fieldRating")}
        active={filter.rating > 0}
        shown={filter.rating > 0 ? t("filter.ratingActive", { count: filter.rating }) : t("catalog.fieldRating")}
        value={String(filter.rating)}
        options={[0, 1, 2, 3, 4, 5].map(n => ({
          value: String(n),
          label:
            n === 0 ? t("filter.all") : t(n === 5 ? "filter.ratingExact" : "filter.ratingAtLeast", { count: n })
        }))}
        onChange={v => set({ rating: Number(v) as Rating })}
      />

      <Popover.Root>
        <Popover.Trigger
          aria-label={t("catalog.fieldLabel")}
          aria-pressed={filter.labels.length > 0}
          className={cn(CHIP, chipTone(filter.labels.length > 0))}
        >
          {filter.labels.length > 0 ? (
            <span
              className="inline-flex gap-0.5"
              aria-label={filter.labels.map(l => t(`catalog.color.${l}`)).join(", ")}
            >
              {filter.labels.map(l => (
                <span
                  key={l}
                  aria-hidden
                  // Any custom colour is one chip: its dot is the rainbow ring, not a single colour.
                  className={cn("size-2.5 rounded-full", l === "custom" && "swatch-rainbow [--ring-w:2px]")}
                  style={l === "custom" ? undefined : { backgroundColor: `var(--label-${l})` }}
                />
              ))}
            </span>
          ) : (
            t("catalog.fieldLabel")
          )}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            side="bottom"
            align="start"
            sideOffset={4}
            collisionPadding={8}
            className="z-(--z-popover)"
          >
            <Popover.Popup aria-label={t("catalog.fieldLabel")} className={cn(POPUP, "p-3")}>
              {/* Several colours can be on at once: each circle toggles. */}
              <div role="group" aria-label={t("catalog.fieldLabel")} className="flex items-center gap-1">
                {FILTER_LABELS.map(l => {
                  const on = filter.labels.includes(l)
                  return (
                    <SwatchRadio
                      key={l}
                      size="md"
                      selected={on}
                      aria-label={t(`catalog.color.${l}`)}
                      onClick={() =>
                        set({ labels: on ? filter.labels.filter(x => x !== l) : [...filter.labels, l] })
                      }
                      custom={l === "custom"}
                      style={l === "custom" ? undefined : { background: `var(--label-${l})` }}
                    />
                  )
                })}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>

      <ChoiceChip
        name={flagName}
        active={filter.flag !== "all"}
        shown={filter.flag === "all" ? flagName : flagLabel[filter.flag]}
        value={filter.flag}
        options={(["all", "pick", "reject", "none"] as const).map(v => ({ value: v, label: flagLabel[v] }))}
        onChange={v => set({ flag: v as CatalogFilter["flag"] })}
      />

      <button
        type="button"
        aria-pressed={filter.unsorted}
        onClick={() => set({ unsorted: !filter.unsorted })}
        className={cn(CHIP, chipTone(filter.unsorted))}
      >
        {t("filter.unsorted")}
      </button>

      <span className="ml-auto flex shrink-0 items-center gap-2 pl-2">
        <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
          {t("filter.count", { shown, total })}
        </span>
        {filtering && (
          <Button variant="text" size="small" onClick={() => onChange(NO_FILTER)}>
            {t("filter.reset")}
          </Button>
        )}
      </span>
    </div>
  )
}
