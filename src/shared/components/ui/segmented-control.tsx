import * as React from "react"
import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"

import { WithTooltip } from "@/shared/components/ui/tooltip"
import { cn } from "@/shared/lib/utils"

// Two to four exclusive options that are always visible (design-system/components/SegmentedControl).
// The chosen option's background slides to the new one (a transform; the width follows at once). With
// "Reduce motion" it jumps. More than four options belong in a Select.

interface SegmentedOption<T extends string> {
  value: T
  label: React.ReactNode
  /** Tooltip of the option (its name, for an icon-only one) and its keyboard shortcut. */
  tooltip?: { label: string; kbd?: string }
}

interface SegmentedControlProps<T extends string> {
  /** Accessible name of the group. */
  label: string
  value: T
  options: SegmentedOption<T>[]
  onValueChange: (value: T) => void
  className?: string
  /** Extra classes for every option, e.g. to let them share the width equally. */
  itemClassName?: string
  /**
   * For a control in the top bar or a tool bar: after a choice made with the pointer, focus goes back to the
   * page so the screen's shortcuts (arrows between photos) keep working. A choice made with the keyboard
   * keeps the focus here, as a radio group does.
   */
  blurOnPointer?: boolean
  /** No option can be chosen; the value still shows. */
  disabled?: boolean
}

/** A radio group drawn as joined buttons with a sliding highlight. */
function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onValueChange,
  className,
  itemClassName,
  blurOnPointer,
  disabled
}: Readonly<SegmentedControlProps<T>>) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [pill, setPill] = React.useState<{ x: number; w: number } | null>(null)

  React.useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const measure = () => {
      const active = root.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')
      if (active) setPill({ x: active.offsetLeft, w: active.offsetWidth })
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => observer.disconnect()
  }, [value, options.length])

  return (
    <RadioGroup
      ref={ref}
      aria-label={label}
      disabled={disabled}
      value={value}
      onValueChange={next => onValueChange(next as T)}
      // A keyboard-made click has detail 0; a mouse or touch click has not.
      onClick={e => {
        if (blurOnPointer && e.detail > 0)
          requestAnimationFrame(() => (document.activeElement as HTMLElement | null)?.blur())
      }}
      data-slot="segmented-control"
      className={cn(
        "relative inline-flex h-(--control) items-stretch rounded-md border border-border bg-surface p-0.5 pointer-coarse:h-11",
        className
      )}
    >
      {pill && (
        <span
          aria-hidden
          // Mounted only after it is measured, so it appears in place and slides only on later changes.
          className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-md bg-surface-hover transition-transform duration-(--dur-base) ease-(--ease-in-out) [transition-duration:calc(var(--dur-base)*var(--motion))]"
          style={{ width: pill.w, transform: `translateX(${pill.x}px)` }}
        />
      )}
      {options.map(option => {
        const radio = (
          <Radio.Root
            key={option.value}
            value={option.value}
            className={cn(
              "relative z-10 inline-flex items-center justify-center gap-2 rounded-md px-3 text-[13px] font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors duration-(--dur-fast) ease-(--ease) hover:text-foreground data-checked:text-foreground",
              "data-disabled:opacity-45",
              itemClassName
            )}
          >
            {option.label}
          </Radio.Root>
        )
        return option.tooltip ? (
          <WithTooltip key={option.value} label={option.tooltip.label} kbd={option.tooltip.kbd}>
            {radio}
          </WithTooltip>
        ) : (
          radio
        )
      })}
    </RadioGroup>
  )
}

export { SegmentedControl }
