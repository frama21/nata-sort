import type { Ambiguity } from "@/core/catalog"

/** Props of `CatalogAmbiguityDialog`. */
export interface CatalogAmbiguityDialogProps {
  /** The entries to ask about; the first is shown. */
  ambiguities: readonly Ambiguity[]
  /** Called with the entry id and the chosen path, or null for none. */
  onResolve: (id: string, path: string | null) => void
  /** Called when the user decides later (button, Escape or close). */
  onLater: () => void
}
