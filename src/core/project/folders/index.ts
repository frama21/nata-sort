// The folders sub-module of the project engine: what a sort folder's name and shortcut may be.
// The project door re-exports this.
export type { NameValidation, ShortcutValidation } from "./types/index.ts"
export {
  isReservedShortcutKey,
  releaseCatalogShortcuts,
  validateFolderName,
  validateShortcut
} from "./helpers/index.ts"
