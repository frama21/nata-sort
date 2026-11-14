import * as React from "react"
import { Switch as BaseSwitch } from "@base-ui/react/switch"

import { cn } from "@/shared/lib/utils"

/**
 * A switch for a setting that applies at once (design-system/components/Switch), on Base UI. The label
 * names the state when it is on ("Reduce motion"), not a question. The knob moves with `--motion`, so
 * it jumps when "Reduce motion" is on.
 */
function Switch({ className, ...props }: React.ComponentProps<typeof BaseSwitch.Root>) {
  return (
    <BaseSwitch.Root
      data-slot="switch"
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-border-strong bg-surface-hover p-0.5 outline-none transition-colors [transition-duration:calc(var(--dur-fast)*var(--motion))] ease-(--ease) data-checked:border-accent-fill data-checked:bg-accent-fill disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-6 pointer-coarse:w-11",
        className
      )}
      {...props}
    >
      <BaseSwitch.Thumb className="block size-3.5 rounded-full bg-foreground transition-transform [transition-duration:calc(var(--dur-fast)*var(--motion))] ease-(--ease-out) data-checked:translate-x-4 data-checked:bg-on-accent pointer-coarse:size-[18px] pointer-coarse:data-checked:translate-x-5" />
    </BaseSwitch.Root>
  )
}

export { Switch }
