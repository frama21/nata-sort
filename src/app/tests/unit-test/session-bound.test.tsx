import { render, screen, waitFor } from "@testing-library/react"
import { createMemoryRouter, Link, RouterProvider } from "react-router"
import { useEffect, useState } from "react"
import { beforeEach, describe, expect, it, vi } from "bun:test"
import userEvent from "@testing-library/user-event"

import { mockModule } from "@/test/mock-module"
import { makeFs } from "@/test/sorter-views-fakes"
import type { FileSystemHook } from "@/features/sorter/types/file-system.types"
import type { FeatureRoute } from "@/shared/types/route.types"

// One "session" per mount of the hook, as the real one: counted when created and when disposed.
const log = { created: 0, disposed: 0 }
const facade = makeFs({ projectName: "Holiday" })
await mockModule("@/app/binding/useSessionFacade", () => ({
  useSessionFacade: () => {
    useState(() => ++log.created)
    useEffect(() => () => void log.disposed++, [])
    return facade
  }
}))

const { SessionBound } = await import("../../routes/SessionBound")
const { withSession } = await import("../../routes/with-session")
const { createAppRoutes } = await import("../../routes/routes")
const { ThemeProvider } = await import("../../providers")

const Page = ({ session }: { session: FileSystemHook }) => <h2>{session.projectName}</h2>

beforeEach(() => {
  log.created = 0
  log.disposed = 0
})

describe("SessionBound", () => {
  it("renders the page with the session, one per mount, disposed on unmount", () => {
    const view = render(<SessionBound Page={Page} />)
    expect(screen.getByRole("heading", { name: "Holiday" })).toBeInTheDocument()
    view.rerender(<SessionBound Page={Page} />)
    expect(log).toEqual({ created: 1, disposed: 0 })
    view.unmount()
    expect(log.disposed).toBe(1)
  })
})

describe("withSession", () => {
  it("gives the same component for the same page", () => {
    expect(withSession(Page)).toBe(withSession(Page))
    expect(withSession(Page)).not.toBe(withSession(() => null))
  })
})

describe("routes with a session", () => {
  const renderAt = (path: string, routes: FeatureRoute[]) => {
    const router = createMemoryRouter(createAppRoutes(routes), { initialEntries: [path] })
    render(
      <ThemeProvider defaultTheme="dark">
        <RouterProvider router={router} />
      </ThemeProvider>
    )
    return router
  }
  const sessionRoute = (path: string): FeatureRoute => ({
    path,
    lazy: async () => ({ Component: Page as never }),
    session: true,
    screen: "page"
  })

  it("hands the page its session", async () => {
    renderAt("/", [sessionRoute("/")])
    expect(await screen.findByRole("heading", { name: "Holiday" }, { timeout: 8000 })).toBeInTheDocument()
  })

  it("keeps one session while the URL moves between the routes of one screen", async () => {
    const Moving = ({ session }: { session: FileSystemHook }) => <Link to="/project/x">{session.projectName}</Link>
    const route = (path: string): FeatureRoute => ({
      ...sessionRoute(path),
      lazy: async () => ({ Component: Moving as never })
    })
    const router = renderAt("/", [route("/"), route("/project/:id")])
    await userEvent.click(await screen.findByRole("link", { name: "Holiday" }, { timeout: 8000 }))
    await waitFor(() => expect(router.state.location.pathname).toBe("/project/x"))
    expect(screen.getByRole("link", { name: "Holiday" })).toBeInTheDocument()
    expect(log).toEqual({ created: 1, disposed: 0 })
  })

  it("still sends a rejected lazy to the route's error boundary", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    renderAt("/", [{ path: "/", session: true, lazy: () => Promise.reject(new Error("chunk failed to load")) }])
    expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toHaveTextContent("chunk failed to load")
    expect(log.created).toBe(0)
    consoleError.mockRestore()
  })
})
