import type { ReactNode } from "react"

/** Props of one setting: name and hint on the left, the control on the right (or under the name when `stacked`). */
export interface SettingRowProps {
  label: string
  hint?: string
  /** The control goes under the name; its hint then goes under the control. */
  stacked?: boolean
  children: ReactNode
}
