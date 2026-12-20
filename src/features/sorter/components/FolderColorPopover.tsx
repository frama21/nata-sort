import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { Popover } from "@base-ui/react/popover"
import { ChevronLeft } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { CustomColorPane } from "@/shared/components/ui/color-picker"
import { SwatchRadio } from "@/shared/components/ui/swatch-radio"
import { CUSTOM_COLOR_START } from "@/shared/lib/paint"
import { FOLDER_COLORS, isHexColor, type HexColor } from "@/core/project"

/**
 * The colour choice of a sort folder (design-system/components/PanelSection, "Folder sortir NATA"): a small
 * popover that hangs from the row's ⋮ button, with the seven preset folder colours and a custom cell (a rainbow
 * ring) as 20 px circles in a 4 x 2 grid (8 px apart). The chosen one has two rings, like the accent circles in
 * Settings; the arrow keys move between them and Escape closes it. The custom cell replaces the grid, in this same
 * popover, with a header (Back, "Custom color") and the colour picker: Back keeps the colour, the first Escape
 * returns to the grid (what was committed stays), the second closes. A preset closes the popover; a custom
 * commit is saved at once and the popover stays. `children` is the ⋮ menu it is anchored to.
 * @param props The component props.
 * @param props.open Whether the popover is shown.
 * @param props.onOpenChange Called when it opens or closes (Escape, an outside click).
 * @param props.current The folder's colour now: a preset class, a custom hex, or the legacy `bg-folder-8` (none chosen).
 * @param props.onPick Called with the colour chosen: a preset class or a hex (once per commit).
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
  const body = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<"grid" | "custom">("grid")
  const refocus = useRef(false)
  const custom: HexColor | null = isHexColor(current) ? current : null

  // Focus follows the view: into the picker's area, and back to the custom cell.
  useEffect(() => {
    if (view === "custom") body.current?.querySelector<HTMLElement>('[role="slider"]')?.focus()
    else if (refocus.current) {
      refocus.current = false
      grid.current?.querySelector<HTMLElement>("[data-custom-cell]")?.focus()
    }
  }, [view])

  const toGrid = () => {
    refocus.current = true
    setView("grid")
  }
  // Escape drops only what is not committed yet (the picker's live preview, held in its own state); a commit stays.
  const cancel = toGrid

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
    <Popover.Root
      open={open}
      onOpenChange={(next, details) => {
        if (!next && view === "custom" && details.reason === "escape-key") {
          // The first Escape leaves the picker; the second closes.
          details.cancel()
          cancel()
          return
        }
        if (!next) setView("grid")
        onOpenChange(next)
      }}
    >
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
            initialFocus={() =>
              grid.current?.querySelector<HTMLElement>('[aria-checked="true"], [data-selected]') ?? true
            }
            className="origin-(--transform-origin) rounded-lg border border-border bg-surface-raised p-3 text-foreground shadow-e1 transition-[opacity,scale] duration-(--dur-base) ease-(--ease-out) outline-none data-ending-style:scale-[calc(1-0.05*var(--motion))] data-ending-style:opacity-0 data-starting-style:scale-[calc(1-0.05*var(--motion))] data-starting-style:opacity-0"
          >
            <div ref={body}>
              {view === "grid" ? (
                <div
                  ref={grid}
                  role="radiogroup"
                  aria-label={t("folder.changeColor")}
                  onKeyDown={onKeyDown}
                  className="grid grid-cols-4 gap-2"
                >
                  {FOLDER_COLORS.map((color, i) => (
                    <SwatchRadio
                      key={color}
                      selected={current === color}
                      aria-label={t("folder.colorOption", { n: i + 1 })}
                      onClick={() => {
                        onPick(color)
                        onOpenChange(false)
                      }}
                      className={color}
                    />
                  ))}
                  <SwatchRadio
                    custom
                    trigger
                    data-custom-cell=""
                    selected={custom !== null}
                    fill={custom}
                    aria-label={custom ? t("colorPicker.customValue", { hex: custom }) : t("colorPicker.custom")}
                    onClick={() => {
                      setView("custom")
                    }}
                  />
                </div>
              ) : (
                <div className="flex w-52 flex-col gap-1.5">
                  <div className="-mt-1 flex items-center gap-1">
                    <Button
                      icon
                      label={t("folder.back")}
                      variant="text"
                      size="small"
                      className="pointer-coarse:min-h-8 pointer-coarse:min-w-8"
                      onClick={toGrid}
                    >
                      <ChevronLeft />
                    </Button>
                    <span className="text-sm font-medium">{t("folder.customColor")}</span>
                  </div>
                  <CustomColorPane
                    label={t("folder.customColor")}
                    start={custom ?? CUSTOM_COLOR_START}
                    onCommit={onPick}
                    onCancel={cancel}
                    className="w-full rounded-none border-0 bg-transparent p-0"
                  />
                </div>
              )}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
