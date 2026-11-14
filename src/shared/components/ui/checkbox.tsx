import * as React from "react"
import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox"
import { CheckIcon } from "lucide-react"

import { cn } from "@/shared/lib/utils"

// A yes/no choice (design-system/components/Checkbox). Neutral by default: the box fills with the text
// colour and the tick takes the page colour. `accent` is for the one main choice on a screen, `danger`
// only for a choice that deletes. For a setting that applies at once use `Switch` instead.

const TONES = {
  neutral: "data-checked:border-foreground data-checked:bg-foreground data-checked:text-background",
  accent: "data-checked:border-accent-fill data-checked:bg-accent-fill data-checked:text-on-accent",
  danger: "data-checked:border-danger-fill data-checked:bg-danger-fill data-checked:text-on-danger-fill"
} as const

interface CheckboxProps extends Omit<React.ComponentProps<typeof BaseCheckbox.Root>, "children"> {
  tone?: keyof typeof TONES
  /** Visible label; the whole label is clickable. Without it, pass `aria-label`. */
  label?: React.ReactNode
  /** One sentence under the label (13 px, muted). */
  description?: React.ReactNode
}

function Checkbox({ tone = "neutral", label, description, className, ...props }: CheckboxProps) {
  const box = (
    <BaseCheckbox.Root
      data-slot="checkbox"
      className={cn(
        "mt-0.5 grid size-4 shrink-0 cursor-pointer place-items-center rounded-xs border border-border-strong bg-surface p-0 outline-none transition-colors duration-(--dur-fast) disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:size-5",
        TONES[tone],
        className
      )}
      {...props}
    >
      <BaseCheckbox.Indicator
        keepMounted
        className="grid place-items-center opacity-0 transition-[opacity,scale] duration-(--dur-fast) ease-(--ease-out) data-checked:scale-100 data-checked:opacity-100 data-unchecked:scale-[calc(1-0.2*var(--motion))] [&_svg]:size-3 pointer-coarse:[&_svg]:size-3.5"
      >
        <CheckIcon strokeWidth={3} />
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  )
  if (!label) return box
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm">
      {box}
      <span className="grid gap-0.5">
        <span>{label}</span>
        {description && <span className="text-[13px] text-muted-foreground">{description}</span>}
      </span>
    </label>
  )
}

export { Checkbox }
