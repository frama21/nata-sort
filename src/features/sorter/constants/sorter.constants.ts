/**
 * Sorter feature constants: folder colors, undo depth, metadata scan tuning,
 * reserved shortcut keys, and viewer/grid geometry.
 */

/** Folder colour classes (the `--folder-N` tokens), cycled through when auto-colouring new folders. */
export const FOLDER_COLORS = [
  "bg-folder-1",
  "bg-folder-2",
  "bg-folder-3",
  "bg-folder-4",
  "bg-folder-5",
  "bg-folder-6",
  "bg-folder-7",
  "bg-folder-8"
] as const

/** Colours saved by earlier versions (Tailwind palette classes), by the new colour that replaces each. */
const LEGACY_FOLDER_COLORS: Record<string, (typeof FOLDER_COLORS)[number]> = {
  "bg-red-500": "bg-folder-1",
  "bg-orange-500": "bg-folder-2",
  "bg-yellow-500": "bg-folder-3",
  "bg-green-500": "bg-folder-3",
  "bg-teal-500": "bg-folder-4",
  "bg-blue-500": "bg-folder-5",
  "bg-indigo-500": "bg-folder-6",
  "bg-purple-500": "bg-folder-7",
  "bg-pink-500": "bg-folder-7"
}

/**
 * A saved folder colour as one of the current ones. Old projects hold Tailwind palette classes;
 * anything unknown becomes the neutral stone colour. The saved file is not rewritten until the next save.
 * @param color The `color` string stored with a folder.
 * @returns A colour class from `FOLDER_COLORS`.
 */
export const normalizeFolderColor = (color: unknown): (typeof FOLDER_COLORS)[number] => {
  if (typeof color !== "string") return "bg-folder-8"
  const current = FOLDER_COLORS.find(c => c === color)
  return current ?? LEGACY_FOLDER_COLORS[color] ?? "bg-folder-8"
}

/** Maximum reversible sort operations kept on the undo stack. */
export const MAX_UNDO = 20

/**
 * Parallel workers for the initial capture-date/metadata scan (bounded so we
 * don't thrash the disk or main thread — see PRINCIPLES.md Principle 6).
 */
export const METADATA_CONCURRENCY = 8

/** Debounce (ms) before persisting freshly-extracted metadata to the DB. */
export const METADATA_PERSIST_DEBOUNCE_MS = 1500

/**
 * Keys already bound to a fixed app action, so a folder sort-shortcut may not
 * reuse them. Keyed by the normalized (lowercase) `KeyboardEvent.key`, valued by
 * the i18n key of a human label used in the conflict message. Every other key is
 * allowed as a shortcut; only modifier combinations (Ctrl/Alt/⌘ + key) are also
 * blocked, and that check happens at capture time (the key string alone can't
 * carry modifier state).
 */
export const RESERVED_SHORTCUT_KEYS: Record<string, string> = {
  u: "reserved.jumpUnsorted",
  p: "reserved.pick",
  x: "reserved.reject",
  " ": "reserved.nextPhoto",
  arrowleft: "reserved.prevPhoto",
  arrowright: "reserved.nextPhoto",
  arrowup: "reserved.navigation",
  arrowdown: "reserved.navigation",
  escape: "reserved.clearSelection",
  enter: "reserved.defaultAction",
  tab: "reserved.focusNav",
  "?": "reserved.openGuide"
}

/** Desktop hover magnifier ("loupe") geometry. */
export const LOUPE_SIZE = 176
export const LOUPE_ZOOM = 2.5

/** Photos rendered per infinite-scroll page in the grid view. */
export const PAGE_SIZE = 60
