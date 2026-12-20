import type { ComponentType } from "react"
import type { RouteObject } from "react-router"

import type { FeatureRoute } from "@/shared/types/route.types"
import { MainLayout } from "../layouts/MainLayout"
import { NotFoundPage, RouteErrorBoundary, RouteLoading } from "./route-fallbacks"
import { SessionLayout } from "./SessionLayout"
import { withSession, type SessionPage } from "./with-session"

/**
 * Turn discovered feature routes into React Router route objects under the main
 * layout. Each feature route gets its own error boundary; unknown paths fall
 * through to the not-found page.
 * @param featureRoutes Routes from `collectFeatureRoutes`.
 * @returns The route tree for `createBrowserRouter` / `createMemoryRouter`.
 */
export const createAppRoutes = (featureRoutes: FeatureRoute[]): RouteObject[] => {
  const toRoute = (r: FeatureRoute): RouteObject => ({
    path: r.path,
    // A page with `session` gets the open project from the app (SessionLayout).
    // A rejected lazy() (e.g. a chunk that failed to download) doesn't reach the
    // route's errorElement on its own; rethrowing at render time routes it there.
    lazy: () =>
      r
        .lazy()
        // The route type leaves the page's props open; without `session` it takes none.
        .then(({ Component }) => ({
          Component: r.session ? withSession(Component as SessionPage) : (Component as ComponentType)
        }))
        .catch((error: unknown) => ({
          Component: () => {
            throw error
          }
        })),
    handle: { title: r.title, screen: r.screen },
    errorElement: <RouteErrorBoundary />
  })
  return [
    {
      element: <MainLayout navRoutes={featureRoutes.filter(r => r.nav)} />,
      HydrateFallback: RouteLoading,
      errorElement: <RouteErrorBoundary />,
      children: [
        ...featureRoutes.filter(r => !r.session).map(toRoute),
        // One session for all the session routes: it stays while the URL moves between them.
        { element: <SessionLayout />, children: featureRoutes.filter(r => r.session).map(toRoute) },
        { path: "*", element: <NotFoundPage />, handle: { title: "route.notFound.title" } }
      ]
    }
  ]
}
