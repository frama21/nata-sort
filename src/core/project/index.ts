// Door of the project engine ("Berkas project"): the project database, the shared catalog, folders and files, and
// the recent projects. Outside code imports from here and nowhere deeper.
export {
  AUDIT_LOG_FILENAME,
  AUDIT_LOG_MAX_LINES,
  FOLDER_COLORS,
  MAX_UNDO,
  METADATA_CONCURRENCY,
  METADATA_PERSIST_DEBOUNCE_MS,
  RESERVED_SHORTCUT_KEYS
} from "./constants/index.ts"
export type {
  AuditEntry,
  FolderColor,
  HexColor,
  Hsv,
  MoveMode,
  NavigationDirection,
  PhotoFile,
  ProjectState,
  Rgb,
  SortFolder,
  SortOperation,
  SortedMapping
} from "./types/index.ts"
export {
  contrastRatio,
  hexToHsv,
  hexToRgb,
  hsvToHex,
  isHexColor,
  luminance,
  normalizeFolderColor,
  parseHex,
  readableOn,
  rgbToHex
} from "./helpers/index.ts"
export { appendAudit } from "./services/index.ts"
export { beginSave, endSave, onSavesChange, pendingSaves, resetSaves } from "./stores/index.ts"
export {
  CATALOG_FILENAME,
  CATALOG_SCHEMA_VERSION,
  NO_MARKS,
  applyAction,
  catalogStatus,
  fingerprint,
  fingerprintOffsets,
  fullHash,
  hasValidBackup,
  inOrder,
  isLabelColor,
  loadMarks,
  marksOf,
  matchCatalog,
  mergeCatalog,
  readCatalog,
  reconcileOnOpen,
  recoverCatalog,
  resolveAmbiguity,
  trackMoves,
  unresolved,
  updateCatalog,
  writeMarks
} from "./catalog/index.ts"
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
  MatchCandidate,
  Marks,
  PresetLabel,
  Rating,
  ReconcileResult
} from "./catalog/index.ts"
export { applyCollectionPlan, planCollectionSync, planSize, syncFolderCollections } from "./collections/index.ts"
export type { ApplyResult, CollectionPlan, CollectionSnapshot, FolderRef } from "./collections/index.ts"
export {
  DB_VERSION,
  PROJECT_DB_FILES,
  acceptDbOnDisk,
  dbChangedOutside,
  holdDbAutosave,
  initProjectDatabase,
  readProjectDb,
  updateDatabaseAfterOperation,
  updateDatabaseCollections,
  updateDatabaseFolders,
  updateDatabaseMetadata,
  updateDatabaseMode
} from "./db/index.ts"
export type { CompleteProjectState, DbApp, ProjectDbView } from "./db/index.ts"
export { applyAssign, clearSortFolder, getUniqueFileName, moveFileHandle, writeFileTo } from "./files/index.ts"
export type { ClearedFolder } from "./files/index.ts"
export {
  validateFolderName,
  isReservedShortcutKey,
  releaseCatalogShortcuts,
  validateShortcut
} from "./folders/index.ts"
export type { NameValidation, ShortcutValidation } from "./folders/index.ts"
export {
  getRecentProject,
  listRecentProjects,
  removeRecentProject,
  renameRecentProject,
  saveRecentProject
} from "./recent/index.ts"
export type { RecentProject } from "./recent/index.ts"
