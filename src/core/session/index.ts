// Door of the session engine ("Sesi project"): the state of an open project and what can be done to it.
export { AHEAD, FILTER_LABELS, LABELS, NO_FILTER } from "./constants/index.ts"
export {
  activeFilterCount,
  isFiltering,
  matchesFilter,
  navWindow,
  selectCanUndo,
  selectCatalogMarks,
  selectCurrentFolder,
  selectCurrentPhoto,
  selectFolderMeta,
  selectOperationStats,
  selectVisible,
  stepVisible,
  trackNav,
  visibleIndices
} from "./helpers/index.ts"
export { createSession, loadFilter, saveFilter } from "./services/index.ts"
export type {
  AssignResult,
  CatalogDamage,
  CatalogFilter,
  FilterLabel,
  NavDirection,
  Session,
  SessionActions,
  SessionError,
  SessionEvent,
  SessionState,
  UndoEntry,
  UndoItem
} from "./types/index.ts"
