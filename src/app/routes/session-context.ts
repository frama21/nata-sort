import { createContext, useContext } from "react"

import type { FileSystemHook } from "@/shared/types/file-system.types"

/** The open project, shared by every page of the session layout. */
export const SessionContext = createContext<FileSystemHook | null>(null)

/**
 * The open project of the session layout the page is in.
 * @returns The session (a page of a route with `session: true` always has one).
 */
export const useRouteSession = (): FileSystemHook => {
  const session = useContext(SessionContext)
  if (!session) throw new Error("useRouteSession needs a route with `session: true`")
  return session
}
