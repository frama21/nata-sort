import type { SettingRowProps } from "../types"

/**
 * A setting: name and hint on the left, the control on the right (or under the name when `stacked`).
 * @param props The component props.
 * @param props.label The setting's name.
 * @param props.hint An explanation under the name (under the control when `stacked`).
 * @param props.stacked Put the control under the name.
 * @param props.children The control.
 * @returns The row.
 */
export const SettingRow = ({ label, hint, stacked, children }: SettingRowProps) => (
  <div
    className={
      stacked
        ? "flex flex-col items-start gap-2 border-b border-border py-3 first:pt-0 last:border-b-0"
        : "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border py-3 first:pt-0 last:border-b-0"
    }
  >
    <span className={stacked ? "flex min-w-0 flex-col gap-0.5" : "flex min-w-0 flex-1 basis-48 flex-col gap-0.5"}>
      <span className="text-sm font-medium">{label}</span>
      {hint && !stacked && <span className="text-xs text-muted-foreground">{hint}</span>}
    </span>
    {children}
    {hint && stacked && <span className="text-xs text-muted-foreground">{hint}</span>}
  </div>
)
