// Reads and writes the shared catalog `.creative-suite.json` in a project folder (design-system/foundations/
// Katalog.mdx, "Aturan tulis"). A write re-reads the file, merges, writes `revision + 1`, and keeps the previous
// valid file as `.creative-suite.json.bak`. A readonly or corrupt catalog is never written.
// The writes here run at once; `stores/catalog.store.ts` queues them one after the other.
import { coreConfig, type FolderPort } from "../../../ports/index.ts"
import { BACKUP_FILENAME, CATALOG_FILENAME, CATALOG_SCHEMA_VERSION } from "../constants/index.ts"
import { catalogStatus, mergeCatalog } from "../helpers/index.ts"
import type { Catalog, CatalogRead, CatalogWrite } from "../types/index.ts"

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

/**
 * Changes the catalog right now: reads it, applies `mutate` to a copy, re-reads, merges (what I changed wins per
 * field), and writes it with `revision + 1` and a `.bak` of the previous valid file. Creates the file when absent.
 * Not queued: callers use `updateCatalog`, which runs one write at a time.
 * @param root The project folder.
 * @param mutate Returns the catalog with my changes (it may change the copy it is given).
 * @returns `written`, or why it was left alone (`readonly`, `corrupt`).
 */
export const updateCatalogNow = async (
  root: FolderPort,
  mutate: (catalog: Catalog) => Catalog
): Promise<CatalogWrite> => {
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
 * Repairs a damaged catalog right now (design-system/foundations/Katalog.mdx, "Rusak, cadangan, dan pemulihan").
 * The damaged file is first copied to `.creative-suite.corrupt-<time>.json` (never deleted). Then a valid `.bak`
 * becomes the catalog, else the damaged file is removed so the next write starts a new catalog.
 * Not queued: callers use `recoverCatalog`.
 * @param root The project folder.
 * @returns `restored` from the backup, `started` for a new catalog, or `ok` when the catalog was not damaged.
 */
export const recoverCatalogNow = async (root: FolderPort): Promise<"restored" | "started" | "ok"> => {
  const current = await readCatalog(root)
  if (current.status !== "corrupt") return "ok"
  // A file name cannot hold ":" on every system, so the ISO time uses "-" instead.
  const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-")
  await writeText(root, `.creative-suite.corrupt-${stamp}.json`, current.text)
  if (await hasValidBackup(root)) {
    const backup = await (await (await root.getFileHandle(BACKUP_FILENAME)).getFile()).text()
    await writeText(root, CATALOG_FILENAME, backup)
    return "restored"
  }
  await root.removeEntry(CATALOG_FILENAME)
  return "started"
}
