import { t } from "@/shared/i18n"
import { RESERVED_SHORTCUT_KEYS } from "../constants/sorter.constants"
import type { SortFolder } from "../types/sorter.types"

export type ShortcutValidation = { ok: true; key: string } | { ok: false; reason: string }

/**
 * True when a key is already bound to a fixed app action (see `RESERVED_SHORTCUT_KEYS`).
 * @param rawKey `KeyboardEvent.key` value to check.
 * @returns Whether the key is reserved.
 */
export const isReservedShortcutKey = (rawKey: string): boolean => rawKey.toLowerCase() in RESERVED_SHORTCUT_KEYS

/**
 * Validate a candidate folder sort-shortcut. Any key is allowed EXCEPT:
 *  - keys already bound to a fixed app action (arrows, Space, U, Esc…);
 *  - keys already assigned to another folder.
 *
 * Modifier combinations (Ctrl/Alt/⌘ + key) are rejected earlier, at capture time,
 * because a pure key string can't carry that information. `folderId` is the
 * folder being edited, excluded from the duplicate check. The normalized
 * (lowercase) key is returned on success — shortcuts match case-insensitively.
 * @param rawKey Key the user pressed.
 * @param folders All current sort folders.
 * @param folderId Folder being edited.
 * @returns The normalized key, or the localized reason it was rejected.
 */
export const validateShortcut = (rawKey: string, folders: SortFolder[], folderId: string): ShortcutValidation => {
  const key = rawKey.toLowerCase()

  if (!key) return { ok: false, reason: t("shortcut.oneChar") }
  if (key in RESERVED_SHORTCUT_KEYS) {
    return { ok: false, reason: t("shortcut.reservedUsed", { action: t(RESERVED_SHORTCUT_KEYS[key]) }) }
  }

  const clash = folders.find(f => f.id !== folderId && f.shortcut?.toLowerCase() === key)
  if (clash) {
    return { ok: false, reason: t("shortcut.clash", { key: key.toUpperCase(), name: clash.name }) }
  }

  return { ok: true, key }
}

/**
 * Releases folder shortcuts that clash with the catalog keys (P and X, any case): the folder stays, its shortcut
 * is cleared. Run when a project opens, so a folder never fires a sort and a flag from one key press.
 * @param folders The project's folders.
 * @returns The folders to use and the names of those that lost their shortcut.
 */
export const releaseCatalogShortcuts = (folders: SortFolder[]): { folders: SortFolder[]; released: string[] } => {
  const released: string[] = []
  const next = folders.map(f => {
    if (f.shortcut?.toLowerCase() !== "p" && f.shortcut?.toLowerCase() !== "x") return f
    released.push(f.name)
    return { ...f, shortcut: null }
  })
  return { folders: next, released }
}
