import type { FileHandlePort, FolderPort } from "../../ports/index.ts"
import type { SortOperation, SortedMapping } from "../../project/index.ts"
import type { Move } from "./catalog-moves.types.ts"
import type { UndoItem } from "./session-state.types.ts"

/** The sort folder photos go into, with its directory. */
export interface AssignTarget {
  id: string
  name: string
  dirHandle: FolderPort
}

/** What one batch of sorts did, to apply to the state in one go. */
export interface AssignBatch {
  assignedDelta: SortedMapping
  handleUpdates: Map<string, FileHandlePort>
  ops: SortOperation[]
  undoItems: UndoItem[]
  catalogMoves: Move[]
}
