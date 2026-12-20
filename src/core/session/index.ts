// Door of the session engine ("Sesi project"): the state of an open project and what can be done to it.
export {
  FILTER_LABELS,
  LABELS,
  NO_FILTER,
  activeFilterCount,
  isFiltering,
  loadFilter,
  matchesFilter,
  saveFilter,
  stepVisible,
  visibleIndices
} from "./filter"
export type { CatalogFilter, FilterLabel } from "./filter"
export { AHEAD, navWindow, trackNav } from "./window"
export type { NavDirection } from "./window"
export { createSession } from "./session"
export {
  selectCanUndo,
  selectCatalogMarks,
  selectCurrentFolder,
  selectCurrentPhoto,
  selectFolderMeta,
  selectOperationStats,
  selectVisible
} from "./selectors"
export type {
  AssignResult,
  CatalogDamage,
  Session,
  SessionActions,
  SessionError,
  SessionEvent,
  SessionState,
  UndoEntry,
  UndoItem
} from "./session.types"
