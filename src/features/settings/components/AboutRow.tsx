import type { AboutRowProps } from "../types"

/**
 * One label-and-value line of Settings > About.
 * @param props The component props.
 * @param props.label The line's name.
 * @param props.children The value.
 * @returns The line.
 */
export const AboutRow = ({ label, children }: AboutRowProps) => (
  <div className="flex items-center justify-between gap-4 py-2.5 text-sm first:pt-0 last:pb-0">
    <span className="text-muted-foreground">{label}</span>
    <span className="min-w-0 truncate text-right">{children}</span>
  </div>
)
