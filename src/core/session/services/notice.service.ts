// What the session says: notices with codes (`tell`), the error of the state, and why the shared catalog was not changed.
import { notify, type NoticeIcon, type NoticeKind, type NoticeParams } from "../../ports/index.ts"
import { hasValidBackup } from "../../catalog/index.ts"
import type { CatalogNotice, SessionContext, SessionError } from "../types/index.ts"

/**
 * Makes the notice service of a session.
 * @param ctx - What the services of the session share.
 * @returns The functions that tell the user something.
 */
export const createNoticeService = (ctx: SessionContext) => {
  const { set, rt } = ctx

  const tell = (kind: Exclude<NoticeKind, "clear">, code: string, icon: NoticeIcon, params?: NoticeParams) =>
    notify({ kind, code, params, icon })
  const clearNotice = () => notify({ kind: "clear" })
  const setError = (error: SessionError | null) => set({ error })

  // A refused name or shortcut: the reason is the error and an error notice (the UI translates both).
  const refuse = (failure: { code: string; params?: NoticeParams }) => {
    setError({ code: failure.code, params: failure.params })
    tell("error", failure.code, "folder", failure.params)
  }

  // Why the shared catalog was not changed: a toast (read-only, failed write) or, when damaged, the banner.
  const noticeCatalog = (result: CatalogNotice) => {
    const code =
      result === "readonly" ? "toast.catalogReadonly" : result === "failed" ? "toast.catalogWriteFailed" : null
    if (!code || rt.catalogNoticeShown) return
    rt.catalogNoticeShown = true
    tell(result === "failed" ? "error" : "info", code, "folder")
  }
  const notice = (result: CatalogNotice) => {
    noticeCatalog(result)
    if (result !== "corrupt") return
    const root = rt.rootHandle
    if (!root) return
    set({ catalogWritable: false })
    void hasValidBackup(root).then(backup => {
      if (rt.rootHandle === root)
        set(s => ({ catalogDamage: { backup, hidden: s.catalogDamage?.hidden ?? false } }))
    })
  }

  return { tell, clearNotice, setError, refuse, notice }
}
