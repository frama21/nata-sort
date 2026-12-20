import type { CatalogAction, Marks } from "@/core/catalog"

/** Props of `MarksBar`. */
export interface MarksBarProps {
  /** Rating, label and flag of the photo in view. */
  marks: Marks
  /** False while the shared catalog is read-only or damaged: the controls are disabled. */
  writable: boolean
  /** Called with the action to apply (a repeat of the current value clears it). */
  onAction: (action: CatalogAction) => void
  /** With `total` and `onReset`: while fewer photos are in view than the folder has, the count and Reset show at the end. */
  shown?: number
  /** How many photos the folder has. */
  total?: number
  /** Called by Reset; shown only while `shown` differs from `total`. */
  onReset?: () => void
  /** Extra classes for the row. */
  className?: string
}
