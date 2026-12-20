import type { CatalogAction, Marks } from "@/core/catalog"

/** Props of `CatalogPanel`. */
export interface CatalogPanelProps {
  /** Rating, label and flag of the photo being viewed, from the shared catalog. */
  marks: Marks
  /** False while the shared catalog is read-only or damaged: the controls are disabled. */
  writable: boolean
  onAction: (action: CatalogAction) => void
}
