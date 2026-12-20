import { useRef, useState, type KeyboardEvent } from "react"
import { Popover } from "@base-ui/react/popover"
import { ChevronLeft } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { CustomColorPane } from "@/shared/components/ui/color-picker"
import { SwatchRadio } from "@/shared/components/ui/swatch-radio"
import { isHexColor, type HexColor } from "@/core/project"
import { CUSTOM_COLOR_START } from "@/shared/lib/paint"
import { cn } from "@/shared/lib/utils"

// design-system/components/SwatchPicker: colour circles in a radio group, with an optional "No color" circle
// (a grey circle with a red slash) first and an optional custom cell last (a rainbow ring that opens the colour
// picker in a popover). The group owns the arrow keys; the chosen circle carries the tab stop.

interface SwatchColor {
  /** The id handed to `onChange`. */
  value: string
  /** Accessible name, also the tooltip. */
  name: string
  /** CSS colour of the circle, e.g. `var(--label-red)`. */
  color: string
  /** Its keyboard shortcut, shown in the tooltip. */
  kbd?: string
}

interface SwatchPickerProps {
  /** Accessible name of the group. */
  label: string
  colors: SwatchColor[]
  /** The chosen colour's `value`, a custom canonical hex, or null for "No color". */
  value: string | null
  /** Adds the "No color" circle first; choosing it calls `onChange(null)`. */
  none?: boolean
  /** Adds the custom cell last: it opens the picker, and `onChange` gets a hex at each commit. */
  custom?: boolean
  /** Small 22 px circles with a roomier gap (the marks bar, beside the rating stars and flags); default off. */
  compact?: boolean
  /** A preset's `value`, a hex (custom), or null (None). A custom colour is reported only when committed. */
  onChange: (value: string | null) => void
  disabled?: boolean
}

// How far each arrow key moves the chosen circle around the cycle.
const ARROW_STEP: Partial<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

/**
 * A group of colour circles.
 * @returns The radio group.
 */
export const SwatchPicker = ({
  label,
  colors,
  value,
  none,
  custom,
  compact,
  onChange,
  disabled
}: SwatchPickerProps) => {
  const { t } = useTranslation()
  // With the custom cell the row has seven circles; they shrink a little so it stays on one line in the left panel.
  let size: "xs" | "ms" | "md" = "md"
  if (compact) size = "xs"
  else if (custom) size = "ms"
  const group = useRef<HTMLDivElement>(null)
  const cell = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [preview, setPreview] = useState<HexColor | null>(null)
  const chosen = isHexColor(value) ? value : null
  const shown = preview ?? chosen
  const close = () => {
    setOpen(false)
    setPreview(null)
  }
  // Escape drops only what is not committed yet (the live preview); a commit stays.
  const cancel = close
  const onKeyDown = (e: KeyboardEvent) => {
    const step = ARROW_STEP[e.key] ?? 0
    // Portalled content (the picker) bubbles its keys through React; they are not ours.
    if (!step || !group.current?.contains(e.target as Node)) return
    // The custom cell is part of the cycle, but landing on it only focuses it (a click would open the picker).
    const cells = [
      ...(group.current?.querySelectorAll<HTMLButtonElement>('[role="radio"], [data-custom-cell]') ?? [])
    ]
    const at = cells.indexOf(document.activeElement as HTMLButtonElement)
    const next = cells[(at + step + cells.length) % cells.length]
    e.preventDefault()
    next.focus()
    if (next.getAttribute("role") === "radio") next.click()
  }
  return (
    <div // NOSONAR: a radiogroup is not focusable itself; the radios inside are (roving focus, ArrowKeys above)
      ref={group}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      // The chosen circle's 4 px outer ring needs more than the default 4 px gap between small circles.
      className={cn("flex flex-wrap items-center", compact ? "gap-2" : "gap-1")}
    >
      {none && (
        <SwatchRadio
          size={size}
          selected={value === null}
          disabled={disabled}
          aria-label={t("catalog.noColor")}
          onClick={() => onChange(null)}
          className={cn(
            "bg-surface-3 bg-[linear-gradient(to_top_right,transparent_calc(50%-0.75px),var(--danger)_50%,transparent_calc(50%+0.75px))]",
            disabled && "opacity-45"
          )}
        />
      )}
      {colors.map(c => (
        <SwatchRadio
          key={c.value}
          size={size}
          selected={value === c.value}
          disabled={disabled}
          aria-label={c.name}
          kbd={c.kbd}
          onClick={() => onChange(c.value)}
          style={{ background: c.color }}
          className={cn(disabled && "opacity-45")}
        />
      ))}
      {custom && (
        <Popover.Root
          open={open}
          onOpenChange={(next, details) => {
            // A press on the cell itself is its own click's business (it toggles), not an outside press.
            if (details.reason === "outside-press" && cell.current?.contains(details.event.target as Node)) {
              details.cancel()
              return
            }
            if (!next) close()
          }}
        >
          <SwatchRadio
            ref={cell}
            custom
            trigger
            size={size}
            data-custom-cell=""
            selected={shown !== null}
            fill={shown}
            disabled={disabled}
            aria-label={shown ? t("colorPicker.customValue", { hex: shown }) : t("colorPicker.custom")}
            aria-haspopup="dialog"
            aria-expanded={open}
            className={cn(disabled && "opacity-45")}
            onClick={() => {
              if (open) return close()
              setOpen(true)
            }}
          />
          <Popover.Portal>
            <Popover.Positioner
              anchor={cell}
              side="bottom"
              align="start"
              sideOffset={6}
              collisionPadding={8}
              className="z-(--z-popover)"
            >
              <Popover.Popup
                ref={pop}
                aria-label={t("colorPicker.custom")}
                initialFocus={() => pop.current?.querySelector<HTMLElement>('[role="slider"]') ?? true}
                finalFocus={cell}
                className="origin-(--transform-origin) rounded-lg border border-border bg-surface-raised p-3 text-foreground shadow-e1 transition-[opacity,scale] duration-(--dur-base) ease-(--ease-out) outline-none data-ending-style:scale-[calc(1-0.05*var(--motion))] data-ending-style:opacity-0 data-starting-style:scale-[calc(1-0.05*var(--motion))] data-starting-style:opacity-0"
              >
                {/* The same header as the folder colour popover: Back (keeps the colour) and a title. */}
                <div className="flex w-52 flex-col gap-1.5">
                  <div className="-mt-1 flex items-center gap-1">
                    <Button
                      icon
                      label={t("colorPicker.back")}
                      variant="text"
                      size="small"
                      className="pointer-coarse:min-h-8 pointer-coarse:min-w-8"
                      onClick={close}
                    >
                      <ChevronLeft />
                    </Button>
                    <span className="text-sm font-medium">{t("catalog.customColor")}</span>
                  </div>
                  <CustomColorPane
                    label={t("colorPicker.custom")}
                    start={chosen ?? CUSTOM_COLOR_START}
                    onLive={setPreview}
                    onCommit={onChange}
                    onCancel={cancel}
                    className="w-full rounded-none border-0 bg-transparent p-0"
                  />
                </div>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  )
}
