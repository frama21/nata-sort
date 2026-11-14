import { cn } from "@/shared/lib/utils"

interface SwitchProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  /** Accessible name; the visible label usually sits next to the switch. */
  "aria-label"?: string
  "aria-labelledby"?: string
  className?: string
}

/**
 * A switch for a setting that applies at once (design-system/components/Switch). The label names
 * the state when it is on ("Reduce motion"), not a question. The knob moves with `--motion`, so it
 * jumps when "Reduce motion" is on.
 */
export const Switch = ({ checked, onCheckedChange, className, ...aria }: SwitchProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onCheckedChange(!checked)}
    className={cn(
      "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-border-strong p-0.5 transition-colors [transition-duration:calc(var(--dur-fast)*var(--motion))] ease-(--ease)",
      checked ? "border-accent-fill bg-accent-fill" : "bg-surface-hover",
      "pointer-coarse:h-6 pointer-coarse:w-11",
      className
    )}
    {...aria}
  >
    <span
      aria-hidden
      className={cn(
        "block size-3.5 rounded-full transition-transform [transition-duration:calc(var(--dur-fast)*var(--motion))] ease-(--ease-out) pointer-coarse:size-[18px]",
        checked ? "translate-x-4 bg-on-accent pointer-coarse:translate-x-5" : "bg-foreground"
      )}
    />
  </button>
)
