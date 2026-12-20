// SHARED CATALOG: the entry of a file that NATA moved (a cut, or its undo) follows it.
import type { FolderPort } from "../../ports/index.ts"
import { trackMoves } from "../../catalog/index.ts"
import type { Move, SessionContext } from "../types/index.ts"
import type { createNoticeService } from "./notice.service.ts"

/**
 * Makes the catalog moves service of a session.
 * @param ctx - What the services of the session share.
 * @param deps - The notice service.
 * @param deps.notice - Tells why the catalog was not changed.
 * @returns Following moved files in the catalog.
 */
export const createCatalogMovesService = (
  ctx: SessionContext,
  deps: { notice: ReturnType<typeof createNoticeService>["notice"] }
) => {
  const { set, rt } = ctx

  const trackCatalogMoves = (root: FolderPort, moves: Move[]) => {
    if (moves.length === 0) return
    // The marks follow the file at once; the photo is at the root again when `to` is its own name.
    set(s => {
      const m = new Map(s.marksByPath)
      for (const mv of moves) {
        const marks = m.get(mv.from)
        m.delete(mv.from)
        if (marks) m.set(mv.to, marks)
      }
      return { marksByPath: m }
    })
    set(s => {
      const next = { ...s.movedPaths }
      for (const mv of moves) {
        if (mv.to === mv.key) delete next[mv.key]
        else next[mv.key] = mv.to
      }
      return { movedPaths: next }
    })
    rt.catalogMoves = (async () => {
      const records: { from: string; to: string; file: File }[] = []
      for (const m of moves) {
        try {
          records.push({ from: m.from, to: m.to, file: await m.handle.getFile() })
        } catch {
          // A file that cannot be read now is left out; the next open finds it by fingerprint.
        }
      }
      deps.notice(await trackMoves(root, records))
    })()
  }

  return { trackCatalogMoves }
}
