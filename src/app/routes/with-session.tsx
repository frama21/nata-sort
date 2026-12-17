import type { ComponentType } from "react"

import { SessionBound, type SessionPage } from "./SessionBound"

const wrappers = new WeakMap<SessionPage, ComponentType>()

/**
 * The page with its session. The same page always gives the same component, so two routes of one screen keep
 * the page (and its session) mounted when the URL moves between them.
 * @param Page The page, as loaded by the route.
 * @returns A component for the router, without props.
 */
export const withSession = (Page: SessionPage): ComponentType => {
  let wrapped = wrappers.get(Page)
  if (!wrapped) {
    wrapped = () => <SessionBound Page={Page} />
    wrappers.set(Page, wrapped)
  }
  return wrapped
}
