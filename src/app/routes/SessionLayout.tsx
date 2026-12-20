import { Outlet } from "react-router"

import { AgentBridge } from "@/features/mcp-bridge"
import { ErrorBanner } from "@/shared/components/ui/error-banner"

import { useSessionFacade } from "../binding/useSessionFacade"
import { SessionContext } from "./session-context"

/**
 * The layout of the routes with `session: true` (see `FeatureRoute.session`): it opens the one session (made
 * on mount, disposed on unmount) and keeps it while the URL moves between those routes, so the start screen
 * can hand the open project to the workspace. The session's error banner and the AI agent bridge live here
 * too: they belong to the session, not to a page, and must not reconnect on every page change.
 */
export const SessionLayout = () => {
  const session = useSessionFacade()
  return (
    <SessionContext value={session}>
      <AgentBridge fs={session} />
      {session.error && <ErrorBanner message={session.error} onClose={session.clearError} />}
      <Outlet />
    </SessionContext>
  )
}
