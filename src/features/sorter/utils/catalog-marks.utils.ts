// Rating, color label and flag of a file in the shared catalog (design-system/components/CatalogMarks):
// the shortcut table, the toggle rules and the lazy write. An entry is created the first time a file gets data.
import {
  fingerprint,
  type Catalog,
  type CatalogFile,
  type Flag,
  type LabelColor,
  type Rating
} from "@/shared/lib/catalog"
import { isInsideModal } from "@/shared/lib/modal"
import { readCatalog, updateCatalog, type CatalogWrite } from "../services/catalog.service"

/** What the catalog says about one file; the default is "no data" and shows no marks. */
export interface Marks {
  rating: Rating
  colorLabel: LabelColor | null
  flag: Flag
}

export const NO_MARKS: Marks = { rating: 0, colorLabel: null, flag: null }

/** What a shortcut asks for; pressing the same value again clears it (rating 0 always clears). */
export type CatalogAction =
  | { kind: "rating"; value: Rating }
  | { kind: "label"; value: LabelColor }
  | { kind: "flag"; value: "pick" | "reject" }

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
 * The marks after an action: the same rating, label or flag again clears it.
 * @param cur The marks now.
 * @param a The action.
 * @returns The new marks.
 */
export const applyAction = (cur: Marks, a: CatalogAction): Marks => {
  if (a.kind === "rating") return { ...cur, rating: a.value === cur.rating ? 0 : a.value }
  if (a.kind === "label") return { ...cur, colorLabel: a.value === cur.colorLabel ? null : a.value }
  return { ...cur, flag: a.value === cur.flag ? null : a.value }
}

export const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1)

/**
 * Reads the marks of every file in the catalog, by file name (a sorted file keeps its name or a numbered copy of it).
 * @param root The project folder.
 * @returns The marks by name; empty without a catalog.
 */
export const loadMarks = async (root: FileSystemDirectoryHandle): Promise<Map<string, Marks>> => {
  const read = await readCatalog(root)
  const map = new Map<string, Marks>()
  if (!read.catalog) return map
  for (const f of Object.values(read.catalog.files)) {
    if (f.rating || f.colorLabel || f.flag)
      map.set(baseName(f.path), { rating: f.rating, colorLabel: f.colorLabel, flag: f.flag })
  }
  return map
}

const findEntry = (c: Catalog, name: string, fp: string | null): string | undefined => {
  const ids = Object.keys(c.files)
  const byName = ids.filter(id => baseName(c.files[id].path) === name)
  const exact = byName.find(id => c.files[id].path === name)
  if (exact ?? byName[0]) return exact ?? byName[0]
  const byFp = fp ? ids.filter(id => c.files[id].fp === fp) : []
  return byFp.length === 1 ? byFp[0] : undefined
}

/**
 * Writes marks for files: an entry is found by name (else a unique fingerprint) or created, so the fingerprint is
 * only needed for a file that has no entry yet. Never throws: a catalog that cannot be written must not fail
 * anything else.
 * @param root The project folder.
 * @param files The files and the marks each should have afterwards.
 * @returns The write result, or `failed`.
 */
export const writeMarks = async (
  root: FileSystemDirectoryHandle,
  files: readonly { name: string; file: File; marks: Marks }[]
): Promise<CatalogWrite | "failed"> => {
  try {
    const fps = await Promise.all(files.map(f => fingerprint(f.file).catch(() => null)))
    return await updateCatalog(root, c => {
      files.forEach((f, i) => {
        const id = findEntry(c, f.name, fps[i])
        if (id) {
          Object.assign(c.files[id], f.marks)
          return
        }
        if (!fps[i]) return // a file that cannot be read cannot get an entry
        const entry: CatalogFile = {
          path: f.name,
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
