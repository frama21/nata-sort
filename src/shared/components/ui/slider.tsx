import * as React from "react"

import { cn } from "@/shared/lib/utils"

// A bare range (design-system/components/Slider, `cs-range`): a 2 px track filled from the left with the accent and a
// neutral thumb. The browser's own keyboard handling; the caller gives the accessible name.

type SliderProps = Omit<React.ComponentProps<"input">, "type" | "value" | "min" | "max"> & {
  value: number
  max: number
}

function Slider({ value, max, className, style, ...props }: Readonly<SliderProps>) {
  const filled = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <input
      type="range"
      data-slot="slider"
      className={cn("range", className)}
      min={0}
      max={max}
      value={value}
      style={{ ...style, "--to": `${filled}%` } as React.CSSProperties}
      {...props}
    />
  )
}

export { Slider }
