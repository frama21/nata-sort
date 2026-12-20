import type { CatalogNotice } from "../types/index.ts"

/** The toast for each result that says the shared catalog was not changed. */
export const CATALOG_TOAST: Partial<Record<CatalogNotice, string>> = {
  readonly: "toast.catalogReadonly",
  failed: "toast.catalogWriteFailed"
}
