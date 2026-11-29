// No-tab mode: reads a project folder on disk and writes rating, label and flag to the shared catalog with the
// same rules as the app (design-system/foundations/Katalog.mdx, "Aturan tulis"): re-read, three-way merge,
// `revision + 1`, `.bak`, `writer.app` = nata-sort, everything validated. Imports are leaf files of `src`
// (no aliases, React or i18n) so Node can run them.
import { randomUUID } from "node:crypto"
import { openAsBlob, readFileSync } from "node:fs"
import { appendFile, readdir, readFile, realpath, rename, stat, writeFile } from "node:fs/promises"
import { basename, join, resolve } from "node:path"

import { isSupportedImage } from "../src/features/media/config/file-formats.ts"
import {
  CATALOG_SCHEMA_VERSION,
  catalogStatus,
  mergeCatalog,
  type Catalog,
  type CatalogFile,
  type CatalogStatus,
  type Flag,
  type LabelColor,
  type Rating
} from "../src/shared/lib/catalog/catalog.ts"
import { fingerprint } from "../src/shared/lib/catalog/fingerprint.ts"
import { PROJECT_DB_FILES, readProjectDb } from "../src/shared/lib/project-db/project-db.ts"
import { ToolError } from "./errors.ts"

const CATALOG_FILE = ".creative-suite.json"
const BACKUP_FILE = ".creative-suite.json.bak"
export const LOG_FILE = ".nata-sort-mcp-log.jsonl"
export const LOG_MAX_LINES = 1000

declare const __MCP_VERSION__: string | undefined // set by scripts/build-mcp.ts in the npx package, where package.json is not beside the code
const VERSION: string =
  typeof __MCP_VERSION__ === "string"
    ? __MCP_VERSION__
    : (JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string })
        .version

export interface Marks {
  rating: Rating
  colorLabel: LabelColor | null
  flag: Flag
}

export interface DiskPhoto extends Marks {
  name: string
  /** The sort folder it is in (by the project database), or null. */
  folder: string | null
  /** Where its file is, relative to the project: its name, or `Folder/name` once a cut moved it. */
  path: string
}

export interface DiskProject {
  name: string
  path: string
  moveMode: "copy" | "cut"
  folders: { id: string; name: string; photos: number }[]
  photos: DiskPhoto[]
}

const NO_MARKS: Marks = { rating: 0, colorLabel: null, flag: null }

/**
 * Checks a photo name from outside: a bare file name, never a path.
 * @param name The name.
 * @returns The same name.
 */
export const validPhotoName = (name: string): string => {
  // oxlint-disable-next-line no-control-regex
  if (!name || name === "." || name === ".." || /[\\/\u0000-\u001f]/.test(name))
    throw new ToolError("INVALID", `"${name}" is not a photo file name`)
  return name
}

/**
 * Resolves `project_path` to a real folder.
 * @param projectPath The path from the tool call.
 * @returns The absolute real path.
 */
const resolveProjectPath = async (projectPath: string): Promise<string> => {
  const abs = resolve(projectPath)
  let real: string
  try {
    real = await realpath(abs)
    if (!(await stat(real)).isDirectory()) throw new Error("not a directory")
  } catch {
    throw new ToolError("NOT_FOUND", `project_path "${projectPath}" is not a folder`)
  }
  return real
}

const readText = (p: string) =>
  readFile(p, "utf8").then(
    t => t,
    () => null
  )

/**
 * Reads a project folder: sort folders, photos and their marks. Writes nothing.
 * @param projectPath The project folder on disk.
 * @returns The project.
 */
export const readProject = async (projectPath: string): Promise<DiskProject> => {
  const root = await resolveProjectPath(projectPath)
  const entries = await readdir(root, { withFileTypes: true })
  const rootPhotos = entries.filter(e => e.isFile() && isSupportedImage(e.name)).map(e => e.name)

  let dbText: string | null = null
  for (const file of PROJECT_DB_FILES.nata) {
    dbText = await readText(join(root, file))
    if (dbText !== null) break
  }
  const db = dbText === null ? null : readProjectDb("nata", dbText)
  if (dbText === null && rootPhotos.length === 0)
    throw new ToolError("NOT_FOUND", `"${projectPath}" has no NATA project database and no photos`)
  const view = db?.view
  const folders = view?.folders ?? []
  const sorted = new Map((view?.files ?? []).map(f => [f.path, f.folder]))
  const folderName = (id: string | undefined) => folders.find(f => f.id === id)?.name ?? null
  let moveMode: "copy" | "cut" = "copy"
  try {
    if ((JSON.parse(dbText ?? "{}") as { moveMode?: string }).moveMode === "cut") moveMode = "cut"
  } catch {
    // unreadable: Copy, the safe default
  }

  const catalog = await readCatalogFile(root)
  const marks = marksByPath(catalog.catalog)
  // A cut moved the file into its sort folder: it is no longer at the root but still a photo of the project.
  const names = new Set(rootPhotos)
  const cut = [...sorted.keys()].filter(k => !names.has(k))
  const photos: DiskPhoto[] = [
    ...rootPhotos.map(name => ({
      name,
      path: name,
      folder: folderName(sorted.get(name)),
      ...(marks.get(name) ?? NO_MARKS)
    })),
    ...cut.map(name => {
      const folder = folderName(sorted.get(name))
      const path = folder ? `${folder}/${name}` : name
      return { name, path, folder, ...(marks.get(path) ?? NO_MARKS) }
    })
  ].sort((a, b) => a.name.localeCompare(b.name))

  return {
    name: basename(root),
    path: root,
    moveMode,
    folders: folders.map(f => ({
      id: f.id,
      name: f.name,
      photos: photos.filter(p => p.folder === f.name).length
    })),
    photos
  }
}

// ---- the shared catalog -------------------------------------------------------------------------------------

interface CatalogRead {
  status: CatalogStatus | "none"
  catalog: Catalog | null
  text: string | null
}

const readCatalogFile = async (root: string): Promise<CatalogRead> => {
  const text = await readText(join(root, CATALOG_FILE))
  if (text === null) return { status: "none", catalog: null, text: null }
  const status = catalogStatus(text)
  return { status, catalog: status === "corrupt" ? null : (JSON.parse(text) as Catalog), text }
}

const marksByPath = (catalog: Catalog | null): Map<string, Marks> => {
  const map = new Map<string, Marks>()
  for (const f of Object.values(catalog?.files ?? {}))
    if (f.rating || f.colorLabel || f.flag)
      map.set(f.path, { rating: f.rating, colorLabel: f.colorLabel, flag: f.flag })
  return map
}

const emptyCatalog = (): Catalog => ({
  app: "creative-suite",
  schemaVersion: CATALOG_SCHEMA_VERSION,
  revision: 0,
  updatedAt: new Date(0).toISOString(),
  writer: { app: "nata-sort", version: VERSION },
  files: {},
  collections: [],
  ext: {}
})

/**
 * Writes a file through a temporary name and a rename, so a crash never leaves half a file.
 * @param path The target file.
 * @param text Its new content.
 */
const writeAtomic = async (path: string, text: string) => {
  const tmp = `${path}.${randomUUID()}.tmp`
  await writeFile(tmp, text)
  await rename(tmp, path)
}

// One catalog write at a time (read-merge-write must not interleave).
let chain: Promise<unknown> = Promise.resolve()

/**
 * Sets rating, label and/or flag of photos in the shared catalog, with no app open.
 * @param projectPath The project folder.
 * @param names Photo names (as `readProject` lists them).
 * @param patch The values to set; omitted fields stay.
 * @returns How many photos were changed.
 */
export const setMarksOnDisk = (projectPath: string, names: string[], patch: Partial<Marks>): Promise<number> => {
  const run = async () => {
    const project = await readProject(projectPath)
    const byName = new Map(project.photos.map(p => [p.name, p]))
    const targets = names.map(n => {
      const p = byName.get(validPhotoName(n))
      if (!p) throw new ToolError("NOT_FOUND", `No photo named "${n}" in the project`)
      return { path: p.path, abs: join(project.path, p.path) }
    })

    const first = await readCatalogFile(project.path)
    if (first.status === "readonly")
      throw new ToolError("FAILED", "The shared catalog is from a newer version: read-only")
    if (first.status === "corrupt")
      throw new ToolError("FAILED", "The shared catalog is damaged: open NATA to repair it")
    const base = first.catalog ?? emptyCatalog()
    const mine = structuredClone(base)
    for (const t of targets) {
      const id = Object.keys(mine.files).find(k => mine.files[k].path === t.path)
      if (id) {
        Object.assign(mine.files[id], patch)
        continue
      }
      let info
      try {
        info = await stat(t.abs)
      } catch {
        throw new ToolError("NOT_FOUND", `The file "${t.path}" is not on disk`)
      }
      const entry: CatalogFile = {
        path: t.path,
        size: info.size,
        mtime: info.mtimeMs,
        fp: await fingerprint(await openAsBlob(t.abs)),
        ...NO_MARKS,
        ...patch,
        keywords: []
      }
      mine.files[randomUUID()] = entry
    }

    const again = await readCatalogFile(project.path)
    if (again.status === "readonly" || again.status === "corrupt")
      throw new ToolError("FAILED", "The shared catalog changed while writing: try again")
    const merged = mergeCatalog(base, mine, again.catalog ?? emptyCatalog())
    merged.updatedAt = new Date().toISOString()
    merged.writer = { app: "nata-sort", version: VERSION }
    const text = JSON.stringify(merged, null, 2) + "\n"
    if (catalogStatus(text) !== "valid")
      throw new ToolError("FAILED", "The catalog would not be valid: nothing written")
    if (again.text !== null) await writeAtomic(join(project.path, BACKUP_FILE), again.text)
    await writeAtomic(join(project.path, CATALOG_FILE), text)
    return targets.length
  }
  const result = chain.then(run, run)
  chain = result.catch(() => undefined)
  return result
}

// ---- audit log ------------------------------------------------------------------------------------------------

/**
 * Appends one line to `.nata-sort-mcp-log.jsonl` in the project folder, keeping the last 1,000 lines.
 * @param projectPath The project folder.
 * @param entry What happened.
 */
export const appendAudit = async (
  projectPath: string,
  entry: { tool: string; params: unknown; ok: boolean; summary?: string; error?: string }
) => {
  const file = join(await resolveProjectPath(projectPath), LOG_FILE)
  await appendFile(file, JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n")
  const lines = (await readFile(file, "utf8")).split("\n").filter(Boolean)
  if (lines.length > LOG_MAX_LINES) await writeAtomic(file, lines.slice(-LOG_MAX_LINES).join("\n") + "\n")
}
