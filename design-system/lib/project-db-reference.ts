// Implementasi acuan pembaca DB lintas app (E3-1), tanpa dependensi. App menyalin logikanya dan lulus fixture di project-db-fixtures.
// Hanya membaca: tidak pernah menulis, mengunci, atau mengubah DB app lain. Kunci tak dikenal diabaikan. Tidak pernah melempar.
import type { LabelColor } from "./apps.ts"
import { isHexColor } from "./color.ts"
import { KNOWN_DB_VERSION } from "./project-db-schema.ts"
import type { DbApp, ProjectDbResult, ProjectDbView, ViewFile, ViewFolder } from "./project-db-schema.ts"

export { PROJECT_DB_FILES } from "./project-db-schema.ts"

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v)
const str = (v: unknown): v is string => typeof v === "string"
const LABELS: string[] = ["red", "yellow", "green", "blue", "purple"]
const CORRUPT: ProjectDbResult = { status: "corrupt" }

function folderList(v: unknown, withParent: boolean): ViewFolder[] {
  const out: ViewFolder[] = []
  for (const f of Array.isArray(v) ? v : []) {
    if (!isObj(f) || !str(f.id) || !str(f.name)) continue
    out.push(withParent && str(f.parentId) ? { id: f.id, name: f.name, parentId: f.parentId } : { id: f.id, name: f.name })
  }
  return out
}

function nata(d: Obj): ProjectDbResult {
  if (!str(d.version)) return CORRUPT
  const major = Number.parseInt(d.version, 10)
  const newer = major > KNOWN_DB_VERSION.nata
  if (!newer && major !== KNOWN_DB_VERSION.nata) return CORRUPT // 1.x atau tak terbaca: app memulai ulang
  if (!Array.isArray(d.folders) || !isObj(d.sortedPhotos) || !Array.isArray(d.operations)) return newer ? { status: "readonly" } : CORRUPT
  const files: ViewFile[] = Object.entries(d.sortedPhotos).flatMap(([path, folder]) => (str(folder) ? [{ path, folder }] : []))
  return { status: newer ? "readonly" : "valid", view: { app: "nata", version: d.version, folders: folderList(d.folders, false), files } }
}

function rona(d: Obj): ProjectDbResult {
  const sv = typeof d.schemaVersion === "number" && Number.isInteger(d.schemaVersion) && d.schemaVersion >= 1 ? d.schemaVersion : 1
  const newer = sv > KNOWN_DB_VERSION.rona
  if (!str(d.version) || !Array.isArray(d.images) || !isObj(d.settings)) return newer ? { status: "readonly" } : CORRUPT
  const files: ViewFile[] = []
  for (const i of d.images) {
    if (!isObj(i) || !str(i.relativePath)) continue
    const f: ViewFile = { path: i.relativePath }
    if (typeof i.rating === "number" && i.rating >= 1 && i.rating <= 5 && Number.isInteger(i.rating)) f.rating = i.rating as 1
    if (str(i.colorLabel) && (LABELS.includes(i.colorLabel) || isHexColor(i.colorLabel))) f.colorLabel = i.colorLabel as LabelColor
    if (i.flag === "pick" || i.flag === "reject") f.flag = i.flag
    if (Array.isArray(i.keywords) && i.keywords.some(str)) f.keywords = i.keywords.filter(str)
    if (i.missing === true) f.missing = true
    files.push(f)
  }
  const view: ProjectDbView = { app: "rona", version: String(sv), folders: [], files }
  if (str(d.name)) view.name = d.name
  return { status: newer ? "readonly" : "valid", view }
}

function kala(d: Obj): ProjectDbResult {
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

const READERS: Record<DbApp, (d: Obj) => ProjectDbResult> = { nata, rona, kala }

/** Baca teks DB `app` menjadi tampilan netral. Tidak pernah melempar dan tidak menulis apa pun. */
export function readProjectDb(app: DbApp, text: string): ProjectDbResult {
  try {
    const d: unknown = JSON.parse(text)
    return isObj(d) ? READERS[app](d) : CORRUPT
  } catch {
    return CORRUPT
  }
}
