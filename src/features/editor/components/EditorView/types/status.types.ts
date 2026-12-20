export interface ProgressBarProps {
  current: number
  total: number
  sorted: number
}

export interface StatusBarProps {
  total: number
  unsorted: number
  selected: number
}

export interface ExternalChangeBannerProps {
  /** Whether to show it. */
  show: boolean
  /** Takes the other version: reloads the project in place. */
  onReload: () => Promise<void>
  /** Keeps this version; the next save replaces the file on disk. */
  onKeep: () => Promise<void>
}
