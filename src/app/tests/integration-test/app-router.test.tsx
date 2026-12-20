import { render, screen, waitFor } from "@testing-library/react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { describe, expect, it, vi } from "bun:test"

import { ThemeProvider } from "@/app/providers"
import { createAppRoutes } from "@/app/routes"
import type { FeatureRoute } from "@/shared/types/route.types"

const pageRoute = (path: string, text: string, extra: Partial<FeatureRoute> = {}): FeatureRoute => ({
  path,
  lazy: async () => ({ Component: () => <h2>{text}</h2> }),
  ...extra
})

const renderAt = (path: string, routes: FeatureRoute[]) => {
  const router = createMemoryRouter(createAppRoutes(routes), { initialEntries: [path] })
  render(
    <ThemeProvider defaultTheme="dark">
      <RouterProvider router={router} />
    </ThemeProvider>
  )
  return router
}

describe("app router", () => {
  it("lazy-loads the feature page for the current path and sets the title", async () => {
    renderAt("/help", [pageRoute("/", "Home"), pageRoute("/help", "Help page", { title: "Bantuan" })])
    // The first render also loads the layout modules, which is slow on a busy machine: wait generously,
    // and wait for the title too (it is set by an effect after the page appears).
    expect(await screen.findByRole("heading", { name: "Help page" }, { timeout: 8000 })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe("Bantuan — NATA"))
  })

  it("lists routes that ask for navigation, in order", async () => {
    renderAt("/help", [
      pageRoute("/", "Home", { nav: { label: "Sortir", order: 0 } }),
      pageRoute("/help", "Help", { nav: { label: "Bantuan", order: 10 } }),
      pageRoute("/hidden", "Hidden")
    ])
    const nav = await screen.findByRole("navigation", { name: "Main navigation" })
    expect([...nav.querySelectorAll("a")].map(a => a.textContent)).toEqual(["Sortir", "Bantuan"])
  })

  it("keeps the top bar minimal on the start screen: no navigation, only GitHub, help and settings", async () => {
    renderAt("/", [
      pageRoute("/", "Home", { nav: { label: "Sortir", order: 0 } }),
      pageRoute("/help", "Help", { nav: { label: "Bantuan", order: 10 } })
    ])
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument()
    expect(screen.queryByRole("navigation", { name: "Main navigation" })).not.toBeInTheDocument()
    // No logo link (design-system Launcher): just the icon buttons. jsdom has no mouse (the phone layout), so Help,
    // which would only open Shortcuts, is not there.
    expect(screen.queryByRole("link", { name: "NATA" })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/frama21/nata-sort"
    )
    expect(screen.queryByRole("button", { name: "Keyboard shortcuts" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument()
  })

  it("shows the not-found page for an unknown path", async () => {
    renderAt("/does-not-exist", [pageRoute("/", "Home")])
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument()
  })

  it("keeps working with no feature routes at all", async () => {
    renderAt("/", [])
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument()
  })

  it("contains a failed lazy route in its own error boundary", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const broken: FeatureRoute = {
      path: "/broken",
      lazy: () => Promise.reject(new Error("chunk failed to load"))
    }
    renderAt("/broken", [pageRoute("/", "Home"), broken])

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("chunk failed to load")
    // The app shell around the route is still rendered.
    expect(screen.getByRole("heading", { name: "NATA" })).toBeInTheDocument()
    expect(consoleError).toHaveBeenCalled()
  })
})
