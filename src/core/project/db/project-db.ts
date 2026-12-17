// Read-only reader of the other apps' project databases (design-system/lib/project-db-reference.ts, E3-1).
// It only reads: no write, lock or change of another app's database. Unknown keys are ignored and it never throws.
// The contract is the design system's fixtures (design-system/lib/project-db-fixtures/cases.json), run by a unit test.
import type { LabelColor } from "../catalog/catalog"
import { isHexColor } from "../color.ts"

export type DbApp = "nata" | "rona" | "kala"

/** Database file names per app, in the order to try them: the first, then older names (NATA only). */
export const PROJECT_DB_FILES: Record<DbApp, string[]> = {
  nata: [".nata-sort-db.json", "nata-sort-db.json", "nata-photo-db.json", "photo-sorter-db.json"],
  rona: [".rona-db.json"], // directory mode only; OPFS mode has no file in the folder, so others cannot read it
  kala: [".kala-video-db.json"]
}

/** The newest version each app knows; anything newer is `readonly`. */
const KNOWN_DB_VERSION = { nata: 2, rona: 2, kala: 5 } as const

/** `valid` is readable; `readonly` comes from a newer version (the view is given when it can be); `corrupt` is damaged, misshapen or an unused version. */
type DbStatus = "valid" | "readonly" | "corrupt"

interface ViewFolder {
  id: string
  name: string
  /** KALA only. */
  parentId?: string
}

/** One media file. Optional fields exist only when the source app stores them and the value is not the default. */
interface ViewFile {
  /** NATA: the file name (key of sortedPhotos). RONA and KALA: the path stored in the database, as is. */
  path: string
  /** An `id` in `folders`: a sort folder (NATA) or a bin folder (KALA). */
  folder?: string
  /** 1 to 5; absent means 0. RONA only. */
  rating?: 1 | 2 | 3 | 4 | 5
  colorLabel?: LabelColor
  flag?: "pick" | "reject"
  keywords?: string[]
  /** RONA only: the original file is no longer found. */
  missing?: true
}

/** The neutral view, the same for the three apps. */
export interface ProjectDbView {
  app: DbApp
  /** The database's format version as stored, e.g. "2.0", "2" (RONA schemaVersion), "5". */
  version: string
  name?: string
  folders: ViewFolder[]
  files: ViewFile[]
}

export interface ProjectDbResult {
  status: DbStatus
  /** Present when `valid`, or `readonly` and still readable. */
  view?: ProjectDbView
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v)
const str = (v: unknown): v is string => typeof v === "string"
const LABELS: string[] = ["red", "yellow", "green", "blue", "purple"]
const CORRUPT: ProjectDbResult = { status: "corrupt" }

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
    if (!isObj(i) || !str(i.relativePath)) continue
    const f: ViewFile = { path: i.relativePath }
    if (typeof i.rating === "number" && i.rating >= 1 && i.rating <= 5 && Number.isInteger(i.rating))
      f.rating = i.rating as 1
    if (str(i.colorLabel) && (LABELS.includes(i.colorLabel) || isHexColor(i.colorLabel)))
      f.colorLabel = i.colorLabel as LabelColor
    if (i.flag === "pick" || i.flag === "reject") f.flag = i.flag
    if (Array.isArray(i.keywords) && i.keywords.some(str)) f.keywords = i.keywords.filter(str)
    if (i.missing === true) f.missing = true
    files.push(f)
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

const READERS: Record<DbApp, (d: Obj) => ProjectDbResult> = { nata: readNata, rona: readRona, kala: readKala }

/**
 * Reads the text of an app's project database into the neutral view. Never throws and writes nothing.
 * @param app Which app's database the text is.
 * @param text The file's content.
 * @returns The status, and the view when it could be read.
 */
export const readProjectDb = (app: DbApp, text: string): ProjectDbResult => {
  try {
    const d: unknown = JSON.parse(text)
    return isObj(d) ? READERS[app](d) : CORRUPT
  } catch {
    return CORRUPT
  }
}
