// The queues of the catalog: every catalog write runs one after the other. The state is the tail of each queue, so
// everything that writes through it (`updateCatalog`, `inOrder`) lives in stores.
import type { FolderPort } from "../../../ports/index.ts"
import { recoverCatalogNow, updateCatalogNow } from "../services/index.ts"
import type { Catalog, CatalogWrite } from "../types/index.ts"

// Whole catalog-changing actions (marks, moves, folder collections) run one after the other in the order the user
// did them, entered BEFORE their async pre-work (fingerprinting, listing). `updateCatalog`'s own queue only orders
// the final read-merge-write, so without this a rating that is still fingerprinting could be written after a sort
// that copies it, and the copy would get the old rating.
let actions: Promise<unknown> = Promise.resolve()

// One write at a time, whatever the caller: two quick sorts must not interleave read-merge-write.
let chain: Promise<unknown> = Promise.resolve()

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
 * Changes the catalog: reads it, applies `mutate` to a copy, re-reads, merges (what I changed wins per field),
 * and writes it with `revision + 1` and a `.bak` of the previous valid file. Creates the file when absent.
 * @param root The project folder.
 * @param mutate Returns the catalog with my changes (it may change the copy it is given).
 * @returns `written`, or why it was left alone (`readonly`, `corrupt`).
 */
export const updateCatalog = (root: FolderPort, mutate: (catalog: Catalog) => Catalog): Promise<CatalogWrite> => {
  const run = () => updateCatalogNow(root, mutate)
  const result = chain.then(run, run)
  chain = result.catch(() => undefined)
  return result
}

/**
 * Repairs a damaged catalog (see `recoverCatalogNow`). Runs in the write queue.
 * @param root The project folder.
 * @returns `restored` from the backup, `started` for a new catalog, or `ok` when the catalog was not damaged.
 */
export const recoverCatalog = (root: FolderPort): Promise<"restored" | "started" | "ok"> => {
  const run = () => recoverCatalogNow(root)
  const result = chain.then(run, run)
  chain = result.catch(() => undefined)
  return result
}
