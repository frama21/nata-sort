// Door of the catalog engine: the shared catalog `.creative-suite.json` (validation, merge, fingerprint, marks,
// matching, tracking moved files). Outside code imports from here and nowhere deeper.
export { CATALOG_FILENAME, CATALOG_SCHEMA_VERSION, NO_MARKS } from "./constants/index.ts"
export type {
  Ambiguity,
  Catalog,
  CatalogAction,
  CatalogFile,
  CatalogRead,
  CatalogStatus,
  CatalogWrite,
  Flag,
  LabelColor,
  Marks,
  MatchCandidate,
  PresetLabel,
  Rating,
  ReconcileResult
} from "./types/index.ts"
export {
  applyAction,
  catalogStatus,
  fingerprintOffsets,
  isLabelColor,
  marksOf,
  matchCatalog,
  mergeCatalog,
  unresolved
} from "./helpers/index.ts"
export { fingerprint, fullHash, hasValidBackup, loadMarks, readCatalog } from "./services/index.ts"
export {
  inOrder,
  reconcileOnOpen,
  recoverCatalog,
  resolveAmbiguity,
  trackMoves,
  updateCatalog,
  writeMarks
} from "./stores/index.ts"
