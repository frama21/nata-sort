// No-tab mode: reads a project folder on disk and writes rating, label and flag to the shared catalog with the
// same rules as the app (design-system/foundations/Katalog.mdx, "Aturan tulis"): re-read, three-way merge,
// `revision + 1`, `.bak`, `writer.app` = nata-sort: the writer is the engine's, over `nodeFolder`. Imports are
// leaf files of `src` (no aliases, React or i18n).
import { readFileSync } from "node:fs"
import { readdir, readFile, realpath, stat } from "node:fs/promises"
import { basename, join, resolve } from "node:path"

import type { FolderPort } from "../src/core/ports/folder.types.ts"
import { isSupportedImage } from "../src/core/media/config/file-formats.ts"
import { configureCore } from "../src/core/ports/config.ts"
import { appendAudit as appendAuditTo } from "../src/core/project/audit.ts"
import { CATALOG_SCHEMA_VERSION, catalogStatus } from "../src/core/project/catalog/catalog.ts"
import { readCatalog } from "../src/core/project/catalog/catalog.service.ts"
import { NO_MARKS, type Marks } from "../src/core/project/catalog/marks.ts"
import { loadMarks, writeMarks } from "../src/core/project/catalog/marks.service.ts"
import { PROJECT_DB_FILES, readProjectDb } from "../src/core/project/db/project-db.ts"
import { ToolError } from "./errors.ts"
import { nodeFolder } from "./node-folder.ts"

export type { Marks }

declare const __MCP_VERSION__: string | undefined // set by scripts/build-mcp.ts in the npx package, where package.json is not beside the code
const VERSION: string =
  typeof __MCP_VERSION__ === "string"
    ? __MCP_VERSION__
    : (JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string })
        .version

// The engine writes `writer.version` from its config: the package version, not the engine's default.
configureCore({ appVersion: VERSION })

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

  const marks = await loadMarks(nodeFolder(root))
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

// What a file the disk does not have looks like to the engine: it cannot be fingerprinted, so it gets no new entry.
const absent = (name: string): File => {
  const file = new File([], name)
  file.slice = () => ({ arrayBuffer: () => Promise.reject(new Error("not on disk")) }) as unknown as Blob
  return file
}

// The file at a project path (`name` or `Folder/name`).
const fileAt = async (root: FolderPort, path: string): Promise<File> => {
  const parts = path.split("/")
  let dir = root
  for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part)
  return (await dir.getFileHandle(parts.at(-1)!)).getFile()
}

// The marks as a catalog would hold them: the engine writes what it is given, so this is where a value that
// is not a rating, label or flag is stopped.
const validMarks = (marks: Marks): boolean =>
  catalogStatus(
    JSON.stringify({
      app: "creative-suite",
      schemaVersion: CATALOG_SCHEMA_VERSION,
      revision: 0,
      updatedAt: "",
      writer: { app: "nata-sort", version: "0" },
      files: { x: { path: "x", size: 0, mtime: 0, fp: "x", ...marks, keywords: [] } },
      collections: [],
      ext: {}
    })
  ) === "valid"

// One catalog write at a time, from the read of the photo's marks to the write: a patch that sets one field must
// not be written with a stale copy of another.
let chain: Promise<unknown> = Promise.resolve()

/**
 * Sets rating, label and/or flag of photos in the shared catalog, with no app open. The write is the engine's
 * (re-read, three-way merge, `revision + 1`, `.bak`), over the project folder as a Node folder.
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
      return { path: p.path, marks: { rating: p.rating, colorLabel: p.colorLabel, flag: p.flag, ...patch } }
    })

    const root = nodeFolder(project.path)
    const first = await readCatalog(root)
    if (first.status === "readonly")
      throw new ToolError("FAILED", "The shared catalog is from a newer version: read-only")
    if (first.status === "corrupt")
      throw new ToolError("FAILED", "The shared catalog is damaged: open NATA to repair it")
    const known = new Set(Object.values(first.catalog?.files ?? {}).map(f => f.path))
    const files = []
    for (const t of targets) {
      if (!validMarks(t.marks)) throw new ToolError("FAILED", "The catalog would not be valid: nothing written")
      let file: File
      try {
        file = await fileAt(root, t.path)
      } catch {
        if (!known.has(t.path)) throw new ToolError("NOT_FOUND", `The file "${t.path}" is not on disk`)
        file = absent(basename(t.path))
      }
      files.push({ ...t, file })
    }

    const result = await writeMarks(root, files)
    if (result === "failed") throw new ToolError("FAILED", "The shared catalog could not be written")
    if (result !== "written") throw new ToolError("FAILED", "The shared catalog changed while writing: try again")
    return targets.length
  }
  const result = chain.then(run, run)
  chain = result.catch(() => undefined)
  return result
}

// ---- audit log ------------------------------------------------------------------------------------------------

/**
 * Appends one line to `.nata-sort-mcp-log.jsonl` in the project folder, keeping the last 1,000 lines (the engine's
 * audit writer). Never throws: a log that cannot be written must not fail the call.
 * @param projectPath The project folder.
 * @param entry What happened.
 * @returns Resolves when the line is written (or the attempt failed).
 */
export const appendAudit = (
  projectPath: string,
  entry: { tool: string; params: unknown; ok: boolean; summary?: string; error?: string }
) => appendAuditTo(nodeFolder(resolve(projectPath)), { at: new Date().toISOString(), ...entry })
