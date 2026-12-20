import { Star } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SwatchRadio } from "@/shared/components/ui/swatch-radio"
import type { Rating } from "@/core/catalog"
import { cn } from "@/shared/lib/utils"
import { FolderDot } from "@/shared/components/ui/folder-dot"
import { Group, IconButton } from "@/shared/components/ui/icon-group"
import { FILTER_LABELS, type CatalogFilter } from "@/core/session"
import { RATINGS } from "../../../constants"
import { CHIP, FLAG_OPTIONS, SPREAD } from "../constants"
import { chipTone } from "../helpers"
import type { FilterControlsProps } from "../types"
import { Captioned } from "./Captioned"

/**
 * The four filters as rows of icons and a chip: Rating, Flag, Label and Unsorted, as siblings. They are shown in the
 * top bar's filter menu (FilterPopover).
 * @param props The component props.
 * @param props.filter The filter now.
 * @param props.onChange Called with the new filter.
 * @param props.folders The sort folders, offered as chips (none: no folder row).
 * @returns The controls.
 */
export const FilterControls = ({ filter, onChange, folders }: FilterControlsProps) => {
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
          {RATINGS.map(n => (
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
          {FLAG_OPTIONS.map(([value, Icon]) => (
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
          <div // NOSONAR: a <fieldset> would change the layout of this scrolling chip row (min-inline-size, overflow)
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
