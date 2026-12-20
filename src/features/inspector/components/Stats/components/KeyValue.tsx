import type { KeyValueProps } from "../types"

/**
 * One row of key and value; the value is tabular and sits at the right.
 * @returns The row.
 */
export const KeyValue = ({ label, value, icon }: KeyValueProps) => (
  <div className="flex items-center justify-between gap-2 text-[13px] leading-[18px]">
    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
      {icon}
      {label}
    </span>
    <span className="tabular-nums">{value.toLocaleString()}</span>
  </div>
)
