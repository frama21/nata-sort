// Read-only reader of the other apps' project databases (design-system/lib/project-db-reference.ts, E3-1).
// It only reads: no write, lock or change of another app's database. Unknown keys are ignored and it never throws.
// The contract is the design system's fixtures (design-system/lib/project-db-fixtures/cases.json), run by a unit test.
import type { LabelColor } from "../../catalog/index.ts"
import { isHexColor } from "../../project/index.ts"
import { CORRUPT, KNOWN_DB_VERSION, LABELS } from "../constants/index.ts"
import type { DbApp, Obj, ProjectDbResult, ProjectDbView, ViewFile, ViewFolder } from "../types/index.ts"

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v)
const str = (v: unknown): v is string => typeof v === "string"

const folderList = (v: unknown, withParent: boolean): ViewFolder[] => {
  const out: ViewFolder[] = []
  for (const f of Array.isArray(v) ? v : []) {
    if (!isObj(f) || !str(f.id) || !str(f.name)) continue
    out.push(
      withParent && str(f.parentId) ? { id: f.id, name: f.name, parentId: f.parentId } : { id: f.id, name: f.name }
    )
  }
  return out
}

const readNata = (d: Obj): ProjectDbResult => {
  if (!str(d.version)) return CORRUPT
  const major = Number.parseInt(d.version, 10)
  const newer = major > KNOWN_DB_VERSION.nata
  if (!newer && major !== KNOWN_DB_VERSION.nata) return CORRUPT // 1.x or unreadable: the app starts over
  if (!Array.isArray(d.folders) || !isObj(d.sortedPhotos) || !Array.isArray(d.operations))
    return newer ? { status: "readonly" } : CORRUPT
  const files: ViewFile[] = Object.entries(d.sortedPhotos).flatMap(([path, folder]) =>
    str(folder) ? [{ path, folder }] : []
  )
  return {
    status: newer ? "readonly" : "valid",
    view: { app: "nata", version: d.version, folders: folderList(d.folders, false), files }
  }
}

const isRating = (v: unknown): v is 1 | 2 | 3 | 4 | 5 =>
  typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5

const isLabel = (v: unknown): v is LabelColor => str(v) && (LABELS.includes(v) || isHexColor(v))

const ronaFile = (i: Obj, path: string): ViewFile => {
  const f: ViewFile = { path }
  if (isRating(i.rating)) f.rating = i.rating
  if (isLabel(i.colorLabel)) f.colorLabel = i.colorLabel
  if (i.flag === "pick" || i.flag === "reject") f.flag = i.flag
  if (Array.isArray(i.keywords) && i.keywords.some(str)) f.keywords = i.keywords.filter(str)
  if (i.missing === true) f.missing = true
  return f
}

const readRona = (d: Obj): ProjectDbResult => {
  const sv =
    typeof d.schemaVersion === "number" && Number.isInteger(d.schemaVersion) && d.schemaVersion >= 1
      ? d.schemaVersion
      : 1
  const newer = sv > KNOWN_DB_VERSION.rona
  if (!str(d.version) || !Array.isArray(d.images) || !isObj(d.settings))
    return newer ? { status: "readonly" } : CORRUPT
  const files: ViewFile[] = []
  for (const i of d.images) {
    if (isObj(i) && str(i.relativePath)) files.push(ronaFile(i, i.relativePath))
  }
  const view: ProjectDbView = { app: "rona", version: String(sv), folders: [], files }
  if (str(d.name)) view.name = d.name
  return { status: newer ? "readonly" : "valid", view }
}

const readKala = (d: Obj): ProjectDbResult => {
  const sv = d.schemaVersion
  if (typeof sv !== "number" || !Number.isInteger(sv) || sv < 1) return CORRUPT
  if (!Array.isArray(d.assets)) return sv > KNOWN_DB_VERSION.kala ? { status: "readonly" } : CORRUPT
  const files: ViewFile[] = []
  for (const a of d.assets) {
    if (!isObj(a) || !str(a.path)) continue
    files.push(str(a.folderId) ? { path: a.path, folder: a.folderId } : { path: a.path })
  }
  const view: ProjectDbView = { app: "kala", version: String(sv), folders: folderList(d.folders, true), files }
  if (isObj(d.project) && str(d.project.name)) view.name = d.project.name
  return { status: sv > KNOWN_DB_VERSION.kala ? "readonly" : "valid", view }
}

/**
 * Reads the text of an app's project database into the neutral view. Never throws and writes nothing.
 * @param app Which app's database the text is.
 * @param text The file's content.
 * @returns The status, and the view when it could be read.
 */
export const readProjectDb = (app: DbApp, text: string): ProjectDbResult => {
  const readers: Record<DbApp, (d: Obj) => ProjectDbResult> = { nata: readNata, rona: readRona, kala: readKala }
  try {
    const d: unknown = JSON.parse(text)
    return isObj(d) ? readers[app](d) : CORRUPT
  } catch {
    return CORRUPT
  }
}
