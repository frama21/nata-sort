/** Props of `FilterSummary`. */
export interface FilterSummaryProps {
  /** Whether a filter is on. */
  filtering: boolean
  /** How many photos are in view. */
  shown: number
  /** How many photos the folder has. */
  total: number
  /** Called by Reset. */
  onReset: () => void
}
