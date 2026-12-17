// Door of the project engine ("Berkas project"): the project database, the shared catalog, folders and files, and
// the recent projects. Outside code imports from here and nowhere deeper.
export { AUDIT_LOG_FILENAME, AUDIT_LOG_MAX_LINES, appendAudit } from "./audit"
export type { AuditEntry } from "./audit"
export { CATALOG_SCHEMA_VERSION, catalogStatus, isLabelColor, mergeCatalog } from "./catalog/catalog"
export type { Catalog, CatalogFile, CatalogStatus, Flag, LabelColor, PresetLabel, Rating } from "./catalog/catalog"
export {
  contrastRatio,
  hexToHsv,
  hexToRgb,
  hsvToHex,
  isHexColor,
  luminance,
  parseHex,
  readableOn,
  rgbToHex
} from "./color"
export type { HexColor, Hsv, Rgb } from "./color"
export { fingerprint, fingerprintOffsets, fullHash } from "./catalog/fingerprint"
export { matchCatalog, unresolved } from "./catalog/match"
export type { MatchCandidate } from "./catalog/match"
export { NO_MARKS, applyAction, marksOf } from "./catalog/marks"
export type { CatalogAction, Marks } from "./catalog/marks"
export { loadMarks, writeMarks } from "./catalog/marks.service"
export {
  CATALOG_FILENAME,
  hasValidBackup,
  inOrder,
  readCatalog,
  recoverCatalog,
  updateCatalog
} from "./catalog/catalog.service"
export type { CatalogRead, CatalogWrite } from "./catalog/catalog.service"
export { reconcileOnOpen, resolveAmbiguity, trackMoves } from "./catalog/track"
export type { Ambiguity, ReconcileResult } from "./catalog/track"
export {
  applyCollectionPlan,
  planCollectionSync,
  planSize,
  syncFolderCollections
} from "./collections/collections"
export type { ApplyResult, CollectionPlan, CollectionSnapshot, FolderRef } from "./collections/collections"
export { PROJECT_DB_FILES, readProjectDb } from "./db/project-db"
export type { DbApp, ProjectDbView } from "./db/project-db"
export {
  DB_VERSION,
  acceptDbOnDisk,
  dbChangedOutside,
  holdDbAutosave,
  initProjectDatabase,
  updateDatabaseAfterOperation,
  updateDatabaseCollections,
  updateDatabaseFolders,
  updateDatabaseMetadata,
  updateDatabaseMode
} from "./db/project-db.service"
export type { CompleteProjectState } from "./db/project-db.service"
export { applyAssign, clearSortFolder, getUniqueFileName, moveFileHandle, writeFileTo } from "./files/file-ops"
export type { ClearedFolder } from "./files/file-ops"
export { validateFolderName } from "./folders/folder-name"
export type { NameValidation } from "./folders/folder-name"
export { isReservedShortcutKey, releaseCatalogShortcuts, validateShortcut } from "./folders/shortcut"
export type { ShortcutValidation } from "./folders/shortcut"
export {
  getRecentProject,
  listRecentProjects,
  removeRecentProject,
  renameRecentProject,
  saveRecentProject
} from "./recent/recent-projects"
export type { RecentProject } from "./recent/recent-projects"
export {
  FOLDER_COLORS,
  MAX_UNDO,
  METADATA_CONCURRENCY,
  METADATA_PERSIST_DEBOUNCE_MS,
  RESERVED_SHORTCUT_KEYS,
  normalizeFolderColor
} from "./project.constants"
export type { FolderColor } from "./project.constants"
export type {
  MoveMode,
  NavigationDirection,
  PhotoFile,
  ProjectState,
  SortFolder,
  SortOperation,
  SortedMapping
} from "./project.types"
export { beginSave, endSave, onSavesChange, pendingSaves, resetSaves } from "./saves"
