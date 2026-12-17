// Rating, color label and flag of a file in the shared catalog (design-system/components/CatalogMarks):
// the shortcut table (the keys are UI) and the lazy write; what marks are and the toggle rules are in the engine. An entry is created the first time a file gets data.
import {
  fingerprint,
  marksOf,
  type Catalog,
  type CatalogAction,
  type CatalogFile,
  type LabelColor,
  type Marks,
  type Rating
} from "@/core/project"
import { isInsideModal } from "@/shared/lib/modal"
import { inOrder, readCatalog, updateCatalog, type CatalogWrite } from "../services/catalog.service"

/** Shift + 6..9 (purple has no key: it is chosen from a menu). */
const LABEL_BY_DIGIT: Record<string, LabelColor> = { "6": "red", "7": "yellow", "8": "green", "9": "blue" }

type KeyInfo = Pick<KeyboardEvent, "code" | "key" | "shiftKey" | "ctrlKey" | "metaKey" | "altKey">

/**
 * Maps a key press to a catalog action. Digits match `code` (`Digit1`, `Numpad1`), because with Shift `key` is a
 * symbol that differs per keyboard layout; P and X match the letter the user typed.
 * @param e The key event (or its relevant fields).
 * @returns The action, or null when the key is not a catalog shortcut.
 */
export const catalogAction = (e: KeyInfo): CatalogAction | null => {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1]
  if (digit && e.shiftKey) {
    if (digit === "0" || digit <= "5") return { kind: "rating", value: Number(digit) as Rating }
    return { kind: "label", value: LABEL_BY_DIGIT[digit] }
  }
  if (e.shiftKey) return null
  if (e.key === "p" || e.key === "P") return { kind: "flag", value: "pick" }
  if (e.key === "x" || e.key === "X") return { kind: "flag", value: "reject" }
  return null
}

/**
 * The catalog action for a key event that should act: not repeated, not already handled, not inside a modal
 * and not while typing in a field.
 * @param e The key event.
 * @returns The action, or null.
 */
export const catalogShortcut = (e: KeyboardEvent): CatalogAction | null => {
  if (e.defaultPrevented || e.repeat) return null
  const target = e.target as HTMLElement | null
  if (isInsideModal(target)) return null
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable))
    return null
  return catalogAction(e)
}

/**
 * Reads the marks of every file in the catalog, by path relative to the project folder.
 * @param root The project folder.
 * @returns The marks by path; empty without a catalog.
 */
export const loadMarks = async (root: FileSystemDirectoryHandle): Promise<Map<string, Marks>> => {
  const read = await readCatalog(root)
  return read.catalog ? marksOf(read.catalog) : new Map()
}

// By path only: two files with the same content (a copy in a sort folder) must keep separate marks.
const findEntry = (c: Catalog, path: string): string | undefined =>
  Object.keys(c.files).find(id => c.files[id].path === path)

/**
 * Writes marks for files: an entry is found by its path or created, so the fingerprint is
 * only needed for a file that has no entry yet. Never throws: a catalog that cannot be written must not fail
 * anything else.
 * @param root The project folder.
 * @param files The files and the marks each should have afterwards.
 * @returns The write result, or `failed`.
 */
const writeMarksNow = async (
  root: FileSystemDirectoryHandle,
  files: readonly { path: string; file: File; marks: Marks }[]
): Promise<CatalogWrite | "failed"> => {
  try {
    const fps = await Promise.all(files.map(f => fingerprint(f.file).catch(() => null)))
    return await updateCatalog(root, c => {
      files.forEach((f, i) => {
        const id = findEntry(c, f.path)
        if (id) {
          Object.assign(c.files[id], f.marks)
          return
        }
        if (!fps[i]) return // a file that cannot be read cannot get an entry
        const entry: CatalogFile = {
          path: f.path,
          size: f.file.size,
          mtime: f.file.lastModified,
          fp: fps[i],
          ...f.marks,
          keywords: []
        }
        c.files[crypto.randomUUID()] = entry
      })
      return c
    })
  } catch (err) {
    console.warn("[Catalog] could not write the marks:", err)
    return "failed"
  }
}

/**
 * writeMarks, queued behind the catalog actions started before it (see `inOrder`).
 * @returns What `writeMarksNow` returns.
 */
export const writeMarks: typeof writeMarksNow = (...args) => inOrder(() => writeMarksNow(...args))
