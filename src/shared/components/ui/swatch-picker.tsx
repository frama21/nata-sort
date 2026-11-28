import { useRef, type KeyboardEvent } from "react"
import { useTranslation } from "react-i18next"

import { SwatchRadio } from "@/shared/components/ui/swatch-radio"
import { cn } from "@/shared/lib/utils"

// design-system/components/SwatchPicker: colour circles in a radio group, with an optional "No color" circle
// (a grey circle with a red slash) first. The group owns the arrow keys; the chosen circle carries the tab stop.

export interface SwatchColor {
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
  /** The chosen colour's `value`, or null for "No color". */
  value: string | null
  /** Adds the "No color" circle first; choosing it calls `onChange(null)`. */
  none?: boolean
  onChange: (value: string | null) => void
  disabled?: boolean
}

/**
 * A group of colour circles.
 * @returns The radio group.
 */
export const SwatchPicker = ({ label, colors, value, none, onChange, disabled }: SwatchPickerProps) => {
  const { t } = useTranslation()
  const group = useRef<HTMLDivElement>(null)
  const onKeyDown = (e: KeyboardEvent) => {
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0
    if (!step) return
    const radios = [...(group.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? [])]
    const at = radios.indexOf(document.activeElement as HTMLButtonElement)
    const next = radios[(at + step + radios.length) % radios.length]
    e.preventDefault()
    next.focus()
    next.click()
  }
  return (
    <div
      ref={group}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="flex flex-wrap items-center gap-1"
    >
      {none && (
        <SwatchRadio
          size="md"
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
          size="md"
          selected={value === c.value}
          disabled={disabled}
          aria-label={c.name}
          kbd={c.kbd}
          onClick={() => onChange(c.value)}
          style={{ background: c.color }}
          className={cn(disabled && "opacity-45")}
        />
      ))}
    </div>
  )
}
