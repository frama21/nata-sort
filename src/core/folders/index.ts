// Door of the folders engine: what a sort folder's name and shortcut may be.
export type { NameValidation, ShortcutValidation } from "./types/index.ts"
export {
  isReservedShortcutKey,
  releaseCatalogShortcuts,
  validateFolderName,
  validateShortcut
} from "./helpers/index.ts"
