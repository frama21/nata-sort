import * as React from "react"
import { Menu } from "@base-ui/react/menu"
import { ChevronUp, MoreVertical } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { Kbd } from "@/shared/components/ui/kbd"
import { cn } from "@/shared/lib/utils"

// A small action menu behind an icon button (design-system/components/Menu), on Base UI: it opens from
// its trigger, closes on an outside click or Escape, and arrow keys, Home and End move between items.
// Items that delete go last and use the danger colour.

export interface DropdownMenuItem {
  label: string
  icon?: React.ReactNode
  /** A key shown at the right with Kbd (the shortcut of this action). */
  kbd?: string
  onSelect: () => void
  destructive?: boolean
}

interface DropdownMenuProps {
  /** Accessible name of the trigger button, e.g. "Actions for Holiday". */
  label: string
  items: DropdownMenuItem[]
  className?: string
  /** The trigger's icon; ⋮ by default. */
  icon?: React.ReactNode
  /** A text trigger (a small tonal accent button with a chevron) instead of the icon button. */
  text?: string
  /** Where the list opens, relative to the trigger. */
  side?: "top" | "bottom"
  /** Your own trigger element (it receives the menu's props), e.g. an action of the phone's action bar. */
  trigger?: React.ReactElement
  /** The shortcut that opens the menu, shown in the icon trigger's tooltip. */
  kbd?: string
}

/** A "more actions" (⋮) button that opens a menu of `items`. */
function DropdownMenu({ label, items, className, icon, text, side = "bottom", trigger, kbd }: DropdownMenuProps) {
  // A menu opened from the keyboard appears without animation (design-system/components/Menu): that is
  // a repeated, deliberate action. A keyboard-made click has `detail === 0`; a mouse or touch tap does not.
  const [fromKeyboard, setFromKeyboard] = React.useState(false)
  return (
    <Menu.Root
      onOpenChange={(open, details) => {
        if (!open) return
        const e = details.event
        setFromKeyboard(e instanceof KeyboardEvent || (e instanceof MouseEvent && e.detail === 0))
      }}
    >
      <Menu.Trigger
        data-slot="dropdown-menu-trigger"
        render={
          trigger ? (
            trigger
          ) : text ? (
            <Button variant="tonal" color="accent" size="small" appendIcon={<ChevronUp />} className={className} />
          ) : (
            // The icon trigger is named by `label`, which is also its tooltip (design-system Button `icon`).
            <Button variant="text" size="small" icon label={label} kbd={kbd} className={className} />
          )
        }
      >
        {trigger ? undefined : (text ?? icon ?? <MoreVertical aria-hidden />)}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side={side} align="end" sideOffset={4} collisionPadding={8} className="z-(--z-popover)">
          <Menu.Popup
            data-slot="dropdown-menu"
            data-keyboard={fromKeyboard || undefined}
            className="min-w-44 origin-(--transform-origin) rounded-lg border border-border bg-surface-raised p-1 text-foreground shadow-e1 transition-[opacity,scale] duration-(--dur-base) ease-(--ease-out) outline-none data-keyboard:transition-none data-ending-style:scale-[calc(1-0.05*var(--motion))] data-ending-style:opacity-0 data-starting-style:scale-[calc(1-0.05*var(--motion))] data-starting-style:opacity-0"
          >
            {items.map(item => (
              <Menu.Item
                key={item.label}
                onClick={item.onSelect}
                className={cn(
                  "flex h-8 cursor-default items-center gap-2 rounded-md px-2 text-sm outline-none select-none pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:shrink-0",
                  "data-highlighted:bg-surface-hover",
                  item.destructive && "text-destructive"
                )}
              >
                {item.icon}
                <span className="flex-1">{item.label}</span>
                {item.kbd && <Kbd>{item.kbd}</Kbd>}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

export { DropdownMenu }
