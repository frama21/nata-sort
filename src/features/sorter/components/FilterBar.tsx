import type { ReactNode } from "react"
import { Popover } from "@base-ui/react/popover"
import { Star } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { SwatchRadio } from "@/shared/components/ui/swatch-radio"
import type { SortFolder } from "@/core/project"
import type { Rating } from "@/core/catalog"
import { cn } from "@/shared/lib/utils"
import { FlagCheckIcon, FlagOutlineIcon, FlagXIcon } from "@/shared/components/ui/flag-icons"
import { FolderDot } from "@/shared/components/ui/folder-dot"
import { Group, IconButton } from "@/shared/components/ui/icon-group"

import { FILTER_LABELS, type CatalogFilter } from "@/core/session"

// design-system/components/FilterBar ("Isi dan perilaku (NATA grid dan filmstrip)"): Rating, Label and Flag are rows of
// icons you tap directly, "Unsorted" is a chip; at the right the result count and, while a filter is on, a text "Reset".
// `compact` (the phone) folds all of them behind one "Filter" dropdown button, so the grid keeps its height.

const CHIP =
  "focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 text-[13px] whitespace-nowrap transition-colors duration-(--dur-fast) ease-(--ease-out) pointer-coarse:h-10"
const chipTone = (on: boolean) =>
  on ? "border-(--accent-strong) bg-accent-soft text-foreground" : "border-border bg-surface text-muted-foreground"

/** The icon boxes of the menu span its width, their buttons spread evenly: every row ends at the same edge. */
const SPREAD = "w-full justify-around px-2"

/** A small muted caption above a group of the filter menu; the group carries its own accessible name. */
const Captioned = ({
  caption,
  className,
  children
}: {
  caption: string
  className?: string
  children: ReactNode
}) => (
  <div className={cn("flex flex-col gap-1.5", className)}>
    <span aria-hidden className="text-xs leading-4 text-muted-foreground">
      {caption}
    </span>
    {children}
  </div>
)

/**
 * The four filters as rows of icons and a chip: Rating, Flag, Label and Unsorted, as siblings. They are shown in the
 * top bar's filter menu (FilterPopover).
 * @param props The component props.
 * @param props.filter The filter now.
 * @param props.onChange Called with the new filter.
 * @param props.folders The sort folders, offered as chips (none: no folder row).
 * @returns The controls.
 */
const FilterControls = ({
  filter,
  onChange,
  folders
}: {
  filter: CatalogFilter
  onChange: (filter: CatalogFilter) => void
  folders: readonly SortFolder[]
}) => {
  const { t } = useTranslation()
  const set = (patch: Partial<CatalogFilter>) => onChange({ ...filter, ...patch })
  const flagName = t("catalog.fieldFlag")
  const flagLabel = {
    all: t("filter.all"),
    pick: t("catalog.pick"),
    reject: t("catalog.reject"),
    none: t("catalog.flagNone")
  }
  return (
    <>
      {/* At least n stars: tap star n to filter, the same star again to clear. */}
      <Captioned caption={t("catalog.fieldRating")}>
        <Group name={t("catalog.fieldRating")} role="radiogroup" className={SPREAD}>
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
      </Captioned>

      {/* One of Picked, No flag, Rejected (left to right, as in the catalog panel); the active one again shows all. */}
      <Captioned caption={flagName}>
        <Group name={flagName} role="radiogroup" className={SPREAD}>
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
      </Captioned>

      {/* Several colours can be on at once: each circle toggles. */}
      <Captioned caption={t("catalog.fieldLabel")}>
        <Group name={t("catalog.fieldLabel")} role="group" className={SPREAD}>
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
      </Captioned>

      <button
        type="button"
        aria-pressed={filter.unsorted}
        onClick={() => set({ unsorted: !filter.unsorted, folders: [] })}
        className={cn(CHIP, chipTone(filter.unsorted), "self-start")}
      >
        {t("filter.unsorted")}
      </button>

      {/* Photos sorted into any of the chosen folders; choosing a folder turns Unsorted off. */}
      {folders.length > 0 && (
        <Captioned caption={t("filter.folder")} className="self-stretch!">
          <div
            role="group"
            aria-label={t("filter.folder")}
            data-slot="filter-folders"
            // A carousel: one row you slide sideways (a finger, or the wheel), snapping to a chip, with soft edges. `w-0
            // min-w-full` keeps the menu as wide as the other rows however many folders there are.
            onWheel={e => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY
            }}
            className="-mx-4 flex w-0 min-w-full touch-pan-x snap-x snap-proximity scroll-px-4 items-center gap-1.5 self-stretch! overflow-x-auto overscroll-x-contain pr-6 pl-4 [mask-image:linear-gradient(to_right,transparent,#000_8px,#000_calc(100%-24px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {folders.map(folder => {
              const on = filter.folders.includes(folder.id)
              return (
                <button
                  key={folder.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    set({
                      unsorted: false,
                      folders: on ? filter.folders.filter(id => id !== folder.id) : [...filter.folders, folder.id]
                    })
                  }
                  className={cn(CHIP, chipTone(on), "snap-start")}
                >
                  <FolderDot color={folder.color} />
                  <span className="max-w-32 truncate">{folder.name}</span>
                </button>
              )
            })}
          </div>
        </Captioned>
      )}
    </>
  )
}

/**
 * The filter menu, opened from the top bar's Filter button (`[data-slot="filter-trigger"]`) in the grid and the
 * single view, on every screen size: the four filters stacked in a popover that stays open while you choose, because
 * several can be on. A press on the button itself is the button's own toggle, not an outside press.
 * @param props The component props.
 * @param props.open Whether the menu is shown.
 * @param props.onOpenChange Called when it opens or closes (an outside press, Escape).
 * @param props.filter The filter now.
 * @param props.onChange Called with the new filter.
 * @param props.folders The sort folders, offered as chips under the other filters.
 * @returns The popover.
 */
export const FilterPopover = ({
  open,
  onOpenChange,
  filter,
  onChange,
  folders
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  filter: CatalogFilter
  onChange: (filter: CatalogFilter) => void
  folders: readonly SortFolder[]
}) => {
  const { t } = useTranslation()
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, details) => {
        // A press on the top bar's Filter button is that button's own toggle: neither an outside press nor the
        // focus leaving the popup for the button closes the menu first (it would reopen on the click).
        const e = details.event
        const hit = e instanceof FocusEvent ? e.relatedTarget : e?.target
        if (!next && hit instanceof Element && hit.closest('[data-slot="filter-trigger"]')) return
        onOpenChange(next)
      }}
    >
      <Popover.Portal>
        <Popover.Positioner
          anchor={() => document.querySelector('[data-slot="filter-trigger"]')}
          side="bottom"
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="z-(--z-popover)"
        >
          <Popover.Popup
            data-slot="filter-popover"
            className="flex w-72 max-w-[calc(100vw-1rem)] origin-(--transform-origin) flex-col items-stretch gap-4 rounded-lg border border-border bg-surface-raised p-4 text-foreground shadow-e1 transition-[opacity,scale] duration-(--dur-base) ease-(--ease-out) outline-none data-ending-style:scale-[calc(1-0.05*var(--motion))] data-ending-style:opacity-0 data-starting-style:scale-[calc(1-0.05*var(--motion))] data-starting-style:opacity-0"
          >
            <Popover.Title className="text-sm leading-5 font-medium text-foreground">
              {t("filter.title")}
            </Popover.Title>
            <FilterControls filter={filter} onChange={onChange} folders={folders} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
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
