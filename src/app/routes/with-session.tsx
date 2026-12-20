import type { ComponentType } from "react"

import type { FileSystemHook } from "@/shared/types/file-system.types"
import { useRouteSession } from "./session-context"

/** A page that takes the open project (a route with `session: true`). */
export type SessionPage = ComponentType<{ session: FileSystemHook }>

/**
 * The page with the session of its layout as the `session` prop.
 * @param Page The page, as loaded by the route.
 * @returns A component for the router, without props.
 */
export const withSession =
  (Page: SessionPage): ComponentType =>
  () => <Page session={useRouteSession()} />
