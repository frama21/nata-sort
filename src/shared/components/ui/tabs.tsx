import * as React from "react"
import { Tabs as BaseTabs } from "@base-ui/react/tabs"

import { cn } from "@/shared/lib/utils"

// Tabs on Base UI (design-system/components/Tabs): one tab in the tab order, arrow keys, Home and End
// move between tabs (either axis), and only the active panel is rendered. A 2 px `accent-strong` line
// marks the active tab and slides to the next one (a transform, not left/width; with "Reduce motion"
// it jumps). Pass `orientation="vertical"` for a list beside the content.

/** Tab set root. Controlled with `value`/`onValueChange`, or uncontrolled with `defaultValue`. */
function Tabs({
  className,
  onValueChange,
  ...props
}: Omit<React.ComponentProps<typeof BaseTabs.Root>, "onValueChange"> & {
  onValueChange?: (value: string) => void
}) {
  return (
    <BaseTabs.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-2", className)}
      onValueChange={value => onValueChange?.(String(value))}
      {...props}
    />
  )
}

function TabsList({ className, children, ...props }: React.ComponentProps<typeof BaseTabs.List>) {
  return (
    <BaseTabs.List
      data-slot="tabs-list"
      activateOnFocus
      className={cn("relative flex items-center gap-1 border-b border-border", className)}
      {...props}
    >
      {children}
      <BaseTabs.Indicator
        data-slot="tabs-indicator"
        className="pointer-events-none absolute z-0 bg-accent-strong transition-transform duration-(--dur-base) ease-(--ease-in-out) [transition-duration:calc(var(--dur-base)*var(--motion))] data-[orientation=horizontal]:bottom-0 data-[orientation=horizontal]:left-0 data-[orientation=horizontal]:h-0.5 data-[orientation=horizontal]:w-(--active-tab-width) data-[orientation=horizontal]:translate-x-(--active-tab-left) data-[orientation=vertical]:top-0 data-[orientation=vertical]:right-0 data-[orientation=vertical]:h-(--active-tab-height) data-[orientation=vertical]:w-0.5 data-[orientation=vertical]:translate-y-(--active-tab-top)"
      />
    </BaseTabs.List>
  )
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof BaseTabs.Tab>) {
  return (
    <BaseTabs.Tab
      data-slot="tabs-trigger"
      className={cn(
        "relative z-10 inline-flex h-(--control) items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors duration-(--dur-fast) ease-(--ease) hover:text-foreground data-active:text-foreground pointer-coarse:h-11",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof BaseTabs.Panel>) {
  return <BaseTabs.Panel data-slot="tabs-content" className={cn("outline-none", className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
