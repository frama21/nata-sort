import { cn } from "@/shared/lib/utils"

// A progress bar with a label and a tabular percentage (design-system/components/Progress). The fill is
// the app accent and moves by `transform` only. The label and the percentage are always there, so
// progress never depends on colour alone.

/**
 * The bar.
 * @param props The component props.
 * @param props.label Names the process; also the bar's accessible name.
 * @param props.value Percent done, 0 to 100.
 * @param props.className Extra classes for the wrapper.
 * @returns The labelled bar.
 */
function Progress({ label, value, className }: Readonly<{ label: string; value: number; className?: string }>) {
  const percent = Math.round(Math.min(Math.max(value, 0), 100))

  return (
    <div data-slot="progress" className={cn("flex min-w-0 flex-col gap-1", className)}>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span>{label}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{percent}%</span>
      </div>
      <div // NOSONAR: <progress> cannot hold the `progress-indicator` fill child, which draws the bar
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1 overflow-hidden rounded-[2px] bg-surface-hover"
      >
        <div
          data-slot="progress-indicator"
          className="h-full w-full origin-left rounded-[2px] bg-accent transition-transform duration-(--dur-base) ease-linear"
          style={{ transform: `scaleX(${percent / 100})` }}
        />
      </div>
    </div>
  )
}

export { Progress }
