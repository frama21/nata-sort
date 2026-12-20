import { render, screen, waitFor } from "@testing-library/react"
import { createMemoryRouter, Link, RouterProvider } from "react-router"
import { useEffect, useState } from "react"
import { beforeEach, describe, expect, it, vi } from "bun:test"
import userEvent from "@testing-library/user-event"

import { mockModule } from "@/test/mock-module"
import { makeFs } from "@/test/sorter-views-fakes"
import type { FileSystemHook } from "@/shared/types/file-system.types"
import type { FeatureRoute } from "@/shared/types/route.types"

// One "session" per mount of the hook, as the real one: counted when created and when disposed.
const log = { created: 0, disposed: 0 }
let facade = makeFs({ projectName: "Holiday" })
await mockModule("@/app/binding/useSessionFacade", () => ({
  useSessionFacade: () => {
    useState(() => ++log.created)
    useEffect(() => () => void log.disposed++, [])
    return facade
  }
}))
// The AI agent bridge is its own module's business: here it only has to be given the session.
await mockModule("@/features/mcp-bridge", () => ({
  AgentBridge: ({ fs }: { fs: FileSystemHook }) => <p data-testid="bridge">{fs.projectName}</p>
}))

const { useRouteSession } = await import("../../routes/session-context")
const { createAppRoutes } = await import("../../routes/routes")
const { ThemeProvider } = await import("../../providers")

const Page = ({ session }: { session: FileSystemHook }) => <h2>{session.projectName}</h2>

beforeEach(() => {
  log.created = 0
  log.disposed = 0
  facade = makeFs({ projectName: "Holiday" })
})

describe("useRouteSession", () => {
  it("needs a route with a session", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const Bare = () => <p>{useRouteSession().projectName}</p>
    expect(() => render(<Bare />)).toThrow("needs a route with `session: true`")
    consoleError.mockRestore()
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
  const sessionRoute = (path: string, Component: unknown = Page): FeatureRoute => ({
    path,
    lazy: async () => ({ Component: Component as never }),
    session: true,
    screen: "page"
  })

  it("hands the page its session, and the AI agent bridge too", async () => {
    renderAt("/", [sessionRoute("/")])
    expect(await screen.findByRole("heading", { name: "Holiday" }, { timeout: 8000 })).toBeInTheDocument()
    expect(screen.getByTestId("bridge")).toHaveTextContent("Holiday")
  })

  it("shows the session's error above the page, with a way to dismiss it", async () => {
    facade = makeFs({ projectName: "Holiday", error: "Could not read the folder" })
    renderAt("/", [sessionRoute("/")])
    expect(await screen.findByText("Could not read the folder", {}, { timeout: 8000 })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Close" }))
    expect(facade.clearError).toHaveBeenCalled()
  })

  it("keeps one session while the URL moves between pages of the session routes", async () => {
    const First = ({ session }: { session: FileSystemHook }) => (
      <Link to="/project/x">first {session.projectName}</Link>
    )
    const Second = ({ session }: { session: FileSystemHook }) => <h2>second {session.projectName}</h2>
    const router = renderAt("/", [sessionRoute("/", First), sessionRoute("/project/:id", Second)])
    await userEvent.click(await screen.findByRole("link", { name: "first Holiday" }, { timeout: 8000 }))
    await waitFor(() => expect(router.state.location.pathname).toBe("/project/x"))
    expect(await screen.findByRole("heading", { name: "second Holiday" })).toBeInTheDocument()
    expect(screen.getByTestId("bridge")).toBeInTheDocument()
    expect(log).toEqual({ created: 1, disposed: 0 })
  })

  it("leaves the pages without a session out of it", async () => {
    renderAt("/plain", [
      sessionRoute("/"),
      { path: "/plain", lazy: async () => ({ Component: (() => <h2>Plain page</h2>) as never }) }
    ])
    expect(await screen.findByRole("heading", { name: "Plain page" }, { timeout: 8000 })).toBeInTheDocument()
    expect(log.created).toBe(0)
    expect(screen.queryByTestId("bridge") === null).toBe(true)
  })

  it("still sends a rejected lazy to the route's error boundary", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    renderAt("/", [{ path: "/", session: true, lazy: () => Promise.reject(new Error("chunk failed to load")) }])
    expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toHaveTextContent("chunk failed to load")
    consoleError.mockRestore()
  })
})
