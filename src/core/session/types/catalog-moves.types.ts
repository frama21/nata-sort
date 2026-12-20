import type { CatalogWrite } from "../../project/index.ts"
import type { FileHandlePort } from "../../ports/index.ts"

/** What the session tells about the shared catalog: a write result, a failure, nothing to do, or a valid catalog. */
export type CatalogNotice = CatalogWrite | "failed" | "none" | "valid"

/** A file NATA moved: its photo key, the catalog path it left, the one it has now, and its new handle. */
export interface Move {
  key: string
  from: string
  to: string
  handle: FileHandlePort
}
