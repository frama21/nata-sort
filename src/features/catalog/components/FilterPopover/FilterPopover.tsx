import { Popover } from "@base-ui/react/popover"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { NO_FILTER, isFiltering } from "@/core/session"

import { FilterControls } from "./components"
import type { FilterPopoverProps } from "./types"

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
export const FilterPopover = ({ open, onOpenChange, filter, onChange, folders }: FilterPopoverProps) => {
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
            {/* The title, and while a filter is on its Reset on the same line (design-system/components/FilterBar). */}
            <div className="-my-1 flex min-h-7 items-center justify-between gap-2">
              <Popover.Title className="text-sm leading-5 font-medium text-foreground">
                {t("filter.title")}
              </Popover.Title>
              {isFiltering(filter) && (
                <Button variant="text" size="small" onClick={() => onChange(NO_FILTER)}>
                  {t("filter.reset")}
                </Button>
              )}
            </div>
            <FilterControls filter={filter} onChange={onChange} folders={folders} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
