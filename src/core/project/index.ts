// Door of the project engine, the base domain model: photo, folder and operation types, colors, the audit log and the
// pending-saves counter. It depends on no other engine; catalog, collections, db, files, folders and recent build on it.
// Outside code imports from here and nowhere deeper.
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
