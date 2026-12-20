import type { CollectionPlan } from "@/core/collections"
import type { MoveMode } from "@/core/project"

/** Props of `CollectionSyncDialog`. */
export interface CollectionSyncDialogProps {
  /** The changes, or null when there are none. */
  plan: CollectionPlan | null
  /** The sort folders. */
  folders: readonly { id: string; name: string }[]
  /** Copy or cut. */
  mode: MoveMode
  /** Applies the changes. */
  onApply: () => void
  /** Closes the project. */
  onClose: () => void
}
