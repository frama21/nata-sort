// Reads and writes the shared catalog `.creative-suite.json` in a project folder (design-system/foundations/
// Katalog.mdx, "Aturan tulis"). A write re-reads the file, merges, writes `revision + 1`, and keeps the previous
// valid file as `.creative-suite.json.bak`. A readonly or corrupt catalog is never written.
import type { FolderPort } from "../../ports/folder.types"
import { coreConfig } from "../../ports/config.ts"
import {
  CATALOG_SCHEMA_VERSION,
  catalogStatus,
  mergeCatalog,
  type Catalog,
  type CatalogStatus
} from "./catalog.ts"

export const CATALOG_FILENAME = ".creative-suite.json"
const BACKUP_FILENAME = ".creative-suite.json.bak"

/** What reading the catalog found: no file yet, or its status and (when valid or readonly) its content. */
export type CatalogRead =
  { status: "none"; catalog: null; text: null } | { status: CatalogStatus; catalog: Catalog | null; text: string }

/** Why a write did not happen: the catalog must not be changed. */
export type CatalogWrite = "written" | "readonly" | "corrupt"

const emptyCatalog = (): Catalog => ({
  app: "creative-suite",
  schemaVersion: CATALOG_SCHEMA_VERSION,
  revision: 0,
  updatedAt: new Date(0).toISOString(),
  writer: { app: "nata-sort", version: coreConfig().appVersion },
  files: {},
  collections: [],
  ext: {}
})

// Whole catalog-changing actions (marks, moves, folder collections) run one after the other in the order the user
// did them, entered BEFORE their async pre-work (fingerprinting, listing). `updateCatalog`'s own queue only orders
// the final read-merge-write, so without this a rating that is still fingerprinting could be written after a sort
// that copies it, and the copy would get the old rating.
let actions: Promise<unknown> = Promise.resolve()

/**
 * Runs a catalog-changing action after every earlier one has finished.
 * @param action The action; it may call `updateCatalog`, but not `inOrder`.
 * @returns What the action returns.
 */
export const inOrder = <T>(action: () => Promise<T>): Promise<T> => {
  const result = actions.then(action, action)
  actions = result.catch(() => undefined)
  return result
}

/**
 * Reads the catalog of a project folder.
 * @param root The project folder.
 * @returns `none` without a file, otherwise its status; the content only for `valid` and `readonly`.
 */
export const readCatalog = async (root: FolderPort): Promise<CatalogRead> => {
  let text: string
  try {
    text = await (await (await root.getFileHandle(CATALOG_FILENAME)).getFile()).text()
  } catch (err) {
    if (err instanceof DOMException && err.name === "NotFoundError")
      return { status: "none", catalog: null, text: null }
    throw err
  }
  const status = catalogStatus(text)
  return { status, catalog: status === "corrupt" ? null : (JSON.parse(text) as Catalog), text }
}

const writeText = async (root: FolderPort, name: string, text: string) => {
  const writable = await (await root.getFileHandle(name, { create: true })).createWritable()
  await writable.write(text)
  await writable.close() // the browser swaps the file in on close, so a failed write leaves the old one
}

// One write at a time, whatever the caller: two quick sorts must not interleave read-merge-write.
let chain: Promise<unknown> = Promise.resolve()

/**
 * Changes the catalog: reads it, applies `mutate` to a copy, re-reads, merges (what I changed wins per field),
 * and writes it with `revision + 1` and a `.bak` of the previous valid file. Creates the file when absent.
 * @param root The project folder.
 * @param mutate Returns the catalog with my changes (it may change the copy it is given).
 * @returns `written`, or why it was left alone (`readonly`, `corrupt`).
 */
export const updateCatalog = (root: FolderPort, mutate: (catalog: Catalog) => Catalog): Promise<CatalogWrite> => {
  const run = async (): Promise<CatalogWrite> => {
    const first = await readCatalog(root)
    if (first.status === "readonly" || first.status === "corrupt") return first.status
    const base = first.catalog ?? emptyCatalog()
    const mine = mutate(structuredClone(base))
    const again = await readCatalog(root)
    if (again.status === "readonly" || again.status === "corrupt") return again.status
    const merged = mergeCatalog(base, mine, again.catalog ?? emptyCatalog())
    merged.updatedAt = new Date().toISOString()
    merged.writer = { app: "nata-sort", version: coreConfig().appVersion }
    if (again.text !== null) await writeText(root, BACKUP_FILENAME, again.text)
    await writeText(root, CATALOG_FILENAME, JSON.stringify(merged, null, 2) + "\n")
    return "written"
  }
  const result = chain.then(run, run)
  chain = result.catch(() => undefined)
  return result
}

/**
 * Whether the backup `.creative-suite.json.bak` holds a valid catalog that can replace a damaged one.
 * @param root The project folder.
 * @returns True for a valid backup; false for none, a damaged one, or a newer schema.
 */
export const hasValidBackup = async (root: FolderPort): Promise<boolean> => {
  try {
    const text = await (await (await root.getFileHandle(BACKUP_FILENAME)).getFile()).text()
    return catalogStatus(text) === "valid"
  } catch {
    return false
  }
}

/**
 * Repairs a damaged catalog (design-system/foundations/Katalog.mdx, "Rusak, cadangan, dan pemulihan"). The damaged
 * file is first copied to `.creative-suite.corrupt-<time>.json` (never deleted). Then a valid `.bak` becomes the
 * catalog, else the damaged file is removed so the next write starts a new catalog. Runs in the write queue.
 * @param root The project folder.
 * @returns `restored` from the backup, `started` for a new catalog, or `ok` when the catalog was not damaged.
 */
export const recoverCatalog = (root: FolderPort): Promise<"restored" | "started" | "ok"> => {
  const run = async () => {
    const current = await readCatalog(root)
    if (current.status !== "corrupt") return "ok" as const
    // A file name cannot hold ":" on every system, so the ISO time uses "-" instead.
    const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-")
    await writeText(root, `.creative-suite.corrupt-${stamp}.json`, current.text)
    if (await hasValidBackup(root)) {
      const backup = await (await (await root.getFileHandle(BACKUP_FILENAME)).getFile()).text()
      await writeText(root, CATALOG_FILENAME, backup)
      return "restored" as const
    }
    await root.removeEntry(CATALOG_FILENAME)
    return "started" as const
  }
  const result = chain.then(run, run)
  chain = result.catch(() => undefined)
  return result
}
