import type { ReactNode } from "react"

export interface StatsProps {
  totalPhotos: number
  sortedCount: number
  /** Operation tallies from the log. */
  stats: { success: number; failed: number }
}

export interface KeyValueProps {
  label: string
  value: number
  icon?: ReactNode
}
