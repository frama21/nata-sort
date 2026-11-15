import { useRef, type KeyboardEvent, type ReactNode } from "react"
import { Popover } from "@base-ui/react/popover"
import { Check } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/shared/lib/utils"
import { FOLDER_COLORS } from "../constants/sorter.constants"

/**
 * The colour choice of a sort folder (design-system/components/PanelSection, "Folder sortir NATA"): a small
 * popover that hangs from the row's ⋮ button, with the eight folder colours as 20 px circles in a 4 x 2 grid
 * (8 px apart). The chosen one has a check and a ring, like the accent circles in Settings; the arrow keys
 * move between them and Escape closes it. `children` is the ⋮ menu it is anchored to.
 * @param props The component props.
 * @param props.open Whether the popover is shown.
 * @param props.onOpenChange Called when it opens or closes (Escape, an outside click).
 * @param props.current The folder's colour class now.
 * @param props.onPick Called with the colour class that was chosen.
 * @param props.children The menu button the popover is anchored to.
 * @returns The anchor wrapping `children`, and the popover when open.
 */
export const FolderColorPopover = ({
  open,
  onOpenChange,
  current,
  onPick,
  children
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  current: string
  onPick: (color: string) => void
  children: ReactNode
}) => {
  const { t } = useTranslation()
  const anchor = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)

  // Arrow keys: left and right step through the circles, up and down jump a row of four.
  const onKeyDown = (e: KeyboardEvent) => {
    const step =
      e.key === "ArrowRight"
        ? 1
        : e.key === "ArrowLeft"
          ? -1
          : e.key === "ArrowDown"
            ? 4
            : e.key === "ArrowUp"
              ? -4
              : 0
    if (!step) return
    e.preventDefault()
    const buttons = [...(grid.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])]
    const i = buttons.findIndex(b => b === document.activeElement)
    buttons[(i + step + buttons.length) % buttons.length]?.focus()
  }

  return (
    <Popover.Root open={open} onOpenChange={next => onOpenChange(next)}>
      <div ref={anchor} className="flex shrink-0">
        {children}
      </div>
      <Popover.Portal>
        <Popover.Positioner
          anchor={anchor}
          side="bottom"
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="z-(--z-popover)"
        >
          <Popover.Popup
            data-slot="folder-color-popover"
            aria-label={t("folder.changeColor")}
            initialFocus={() => grid.current?.querySelector<HTMLElement>('[aria-checked="true"]') ?? true}
            className="origin-(--transform-origin) rounded-lg border border-border bg-surface-raised p-3 text-foreground shadow-e1 transition-[opacity,scale] duration-(--dur-base) ease-(--ease-out) outline-none data-ending-style:scale-[calc(1-0.05*var(--motion))] data-ending-style:opacity-0 data-starting-style:scale-[calc(1-0.05*var(--motion))] data-starting-style:opacity-0"
          >
            <div
              ref={grid}
              role="radiogroup"
              aria-label={t("folder.changeColor")}
              onKeyDown={onKeyDown}
              className="grid grid-cols-4 gap-2"
            >
              {FOLDER_COLORS.map((color, i) => {
                const on = current === color
                return (
                  <button
                    key={color}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={t("folder.colorOption", { n: i + 1 })}
                    tabIndex={on ? 0 : -1}
                    onClick={() => onPick(color)}
                    className={cn(
                      "grid size-5 place-items-center rounded-full text-brand-ink outline-none focus-visible:shadow-[0_0_0_2px_var(--focus-inner),0_0_0_4px_var(--focus-outer)] pointer-coarse:size-8",
                      color,
                      on && "shadow-[0_0_0_2px_var(--surface-2),0_0_0_4px_var(--fg)]"
                    )}
                  >
                    {on && <Check aria-hidden className="size-3" />}
                  </button>
                )
              })}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
