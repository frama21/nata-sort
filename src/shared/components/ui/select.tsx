import { Select as BaseSelect } from "@base-ui/react/select"
import { CheckIcon, ChevronDownIcon } from "lucide-react"

import { cn } from "@/shared/lib/utils"

// A choice from a short list (design-system/components/Select), on Base UI's Select: a listbox that opens
// from its trigger, with the arrow keys, type-ahead, Escape and focus return built in.

export interface SelectOption<T extends string> {
  value: T
  label: string
}

/**
 * A select. The trigger is the same box as an Input, with a chevron on the right.
 * @returns The trigger and, when open, the list.
 */
export function Select<T extends string>({
  label,
  value,
  options,
  onValueChange,
  className
}: Readonly<{
  /** Accessible name of the trigger. */
  label: string
  value: T
  options: SelectOption<T>[]
  onValueChange: (value: T) => void
  className?: string
}>) {
  return (
    <BaseSelect.Root value={value} items={options} onValueChange={next => next && onValueChange(next as T)}>
      <BaseSelect.Trigger
        aria-label={label}
        data-slot="select-trigger"
        className={cn(
          "inline-flex h-(--control) min-w-40 items-center justify-between gap-2 rounded-md border border-border-strong bg-surface-raised pr-2 pl-3 text-sm text-foreground outline-none pointer-coarse:h-11",
          className
        )}
      >
        <BaseSelect.Value />
        <BaseSelect.Icon className="text-muted-foreground">
          <ChevronDownIcon aria-hidden className="size-4" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          alignItemWithTrigger={false}
          side="bottom"
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="z-(--z-popover)"
        >
          <BaseSelect.Popup
            data-slot="select-popup"
            className="min-w-(--anchor-width) origin-(--transform-origin) rounded-lg border border-border bg-surface-raised p-1 text-foreground shadow-e1 transition-[opacity,scale] duration-(--dur-base) ease-(--ease-out) outline-none data-ending-style:scale-[calc(1-0.05*var(--motion))] data-ending-style:opacity-0 data-starting-style:scale-[calc(1-0.05*var(--motion))] data-starting-style:opacity-0"
          >
            <BaseSelect.List>
              {options.map(o => (
                <BaseSelect.Item
                  key={o.value}
                  value={o.value}
                  className="flex h-8 cursor-default items-center gap-2 rounded-md pr-2 pl-2 text-sm outline-none select-none pointer-coarse:h-11 data-highlighted:bg-surface-hover"
                >
                  <BaseSelect.ItemText className="flex-1">{o.label}</BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator>
                    <CheckIcon aria-hidden className="size-4" />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
