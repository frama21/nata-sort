import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "bun:test"
import { createMemoryRouter, RouterProvider } from "react-router"

import { useProjectStore } from "@/shared/stores/project.store"
import { useViewMode } from "@/shared/stores/view-mode.store"
import type { FeatureRoute } from "@/shared/types/route.types"
import { MainLayout } from "../../layouts/MainLayout"
import { Navbar } from "../../layouts/Navbar"

afterEach(() => {
  useProjectStore.setState({ name: null, close: null })
  useViewMode.setState({ viewMode: "single" })
  document.body.innerHTML = ""
})

const mountAt = (path: string, element: React.ReactNode) => {
  const router = createMemoryRouter([{ path: "*", element }], { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

describe("Navbar with a project open", () => {
  it("shows the project name, the view switch and Close project", async () => {
    const close = vi.fn()
    useProjectStore.setState({ name: "Bookparty", close })
    const user = userEvent.setup()
    mountAt("/project/x", <Navbar navRoutes={[]} />)

    expect(screen.getByText("Bookparty")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "NATA" })).toHaveAttribute("href", "/")
    expect(screen.queryByRole("navigation", { name: "Main navigation" })).toBeNull()

    await user.click(screen.getByRole("radio", { name: "Grid" }))
    expect(useViewMode.getState().viewMode).toBe("grid")
    await user.click(screen.getByRole("radio", { name: "Single" }))
    expect(useViewMode.getState().viewMode).toBe("single")

    await user.click(screen.getByRole("button", { name: "Close project" }))
    expect(close).toHaveBeenCalledTimes(1)
  })
})

describe("MainLayout", () => {
  const routes: FeatureRoute[] = []
  const layout = <MainLayout navRoutes={routes} />

  it("moves focus to main and scrolls it to the top on a screen change, but not on first load", async () => {
    const scrollTo = vi.fn()
    const router = createMemoryRouter(
      [
        {
          element: layout,
          children: [
            { path: "/", element: <p>Home</p>, handle: { title: "route.notFound.title" } },
            { path: "/other", element: <p>Other</p> }
          ]
        }
      ],
      { initialEntries: ["/"] }
    )
    render(<RouterProvider router={router} />)
    const main = screen.getByRole("main")
    main.scrollTo = scrollTo
    expect(document.activeElement).not.toBe(main)
    expect(document.title).toBe("Page not found — NATA")

    await act(() => router.navigate("/other"))
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
    expect(document.activeElement).toBe(main)
    expect(document.documentElement.lang).toBe("en")
  })

  it("leaves focus alone while a modal dialog is open", async () => {
    const router = createMemoryRouter(
      [
        {
          element: layout,
          children: [
            { path: "/", element: <p>Home</p> },
            { path: "/other", element: <p>Other</p> }
          ]
        }
      ],
      { initialEntries: ["/"] }
    )
    render(<RouterProvider router={router} />)
    const modal = document.createElement("div")
    modal.dataset.modal = "true"
    document.body.appendChild(modal)
    await act(() => router.navigate("/other"))
    expect(document.activeElement).not.toBe(screen.getByRole("main"))
    fireEvent.keyDown(document.body, { key: "x" })
  })
})
