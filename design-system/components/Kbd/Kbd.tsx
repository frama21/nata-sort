import type { ReactNode } from "react"

export interface KbdProps {
  /** Nama tombol dalam bahasa UI, mis. "Spasi", "Ctrl Z". */
  children: ReactNode
}

/** Penanda tombol keyboard untuk tooltip, menu, dan ShortcutHelp. */
export function Kbd({ children }: KbdProps) {
  return <kbd className="cs-kbd">{children}</kbd>
}
