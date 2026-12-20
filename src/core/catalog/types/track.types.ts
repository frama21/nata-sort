import type { CatalogStatus } from "./catalog.types.ts"

/** One file that moved: its path relative to the project folder before and after, and the file (at its new place). */
export interface MoveRecord {
  from: string
  to: string
  file: File
}

/** A file on disk that an entry with several candidates may have moved to. */
export interface CatalogCandidate {
  path: string
  size: number
  modified: number
}

/** An entry whose file has more than one candidate: the user is asked which one it is. */
export interface Ambiguity {
  id: string
  path: string
  candidates: CatalogCandidate[]
}

export interface ReconcileResult {
  status: "none" | CatalogStatus
  ambiguous: Ambiguity[]
}
