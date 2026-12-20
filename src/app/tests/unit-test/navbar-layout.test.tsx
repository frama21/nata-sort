import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"
import { createMemoryRouter, RouterProvider } from "react-router"

import { useProjectStore } from "@/shared/stores/project.store"
import { useViewMode } from "@/shared/stores/view-mode.store"
import type { FeatureRoute } from "@/shared/types/route.types"
import { MainLayout } from "../../layouts/MainLayout"
import { Navbar } from "../../layouts/Navbar"
import { configureCore, resetCore } from "@/core/ports"
import { stubWidth } from "@/test/sorter-views-fakes"
import { unstubAllGlobals } from "@/test/globals"

afterEach(() => {
  unstubAllGlobals()
  useProjectStore.setState({ name: null, close: null, actions: null })
  useViewMode.setState({ viewMode: "single" })
  document.body.innerHTML = ""
})

const mountAt = (path: string, element: React.ReactNode) => {
  const router = createMemoryRouter([{ path: "*", element }], { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

describe("Navbar with a project open", () => {
  it("on a wide screen has the same project menu and Filter button, plus the view switch", async () => {
    stubWidth(1280)
    const close = vi.fn()
    useProjectStore.setState({ name: "Bookparty", close })
    const user = userEvent.setup()
    mountAt("/project/x", <Navbar navRoutes={[]} />)

    expect(screen.getByRole("button", { name: "Project menu" })).toHaveTextContent("Bookparty")
    expect(screen.queryByRole("navigation", { name: "Main navigation" })).toBeNull()
    expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Close project" })).toBeNull()

    await user.click(screen.getByRole("radio", { name: "Grid" }))
    expect(useViewMode.getState().viewMode).toBe("grid")
    await user.click(screen.getByRole("radio", { name: "Single" }))
    expect(useViewMode.getState().viewMode).toBe("single")

    await user.click(screen.getByRole("button", { name: "Project menu" }))
    await user.click(await screen.findByRole("menuitem", { name: "Close project" }))
    expect(close).toHaveBeenCalledTimes(1)
  })

  describe("with a recent list", () => {
    const records = new Map<
      string,
      { id: string; name: string; photoCount: number; updatedAt: number; handle: object }
    >()
    beforeEach(() => {
      records.clear()
      for (const [i, name] of ["Bookparty", "Trip", "Wedding"].entries())
        records.set(`p${i}`, { id: `p${i}`, name, photoCount: 3, updatedAt: i, handle: { kind: "directory" } })
      resetCore()
      configureCore({
        recents: {
          list: async () => [...records.values()],
          get: async id => records.get(id),
          put: async r => void records.set(r.id, r as never),
          delete: async id => void records.delete(id)
        }
      })
    })
    afterEach(() => resetCore())
    // The submenu opens with the arrow key from the focused item (a pointer press also toggles it on hover).
    const openSwitch = async (user: ReturnType<typeof userEvent.setup>) => {
      ;(await screen.findByRole("menuitem", { name: "Switch project" })).focus()
      await user.keyboard("{ArrowRight}")
    }

    it("turns the project name into a menu and has a Filter button in place of Close", async () => {
      const close = vi.fn()
      useProjectStore.setState({
        name: "Bookparty",
        close,
        actions: { id: "p0", rename: vi.fn(), switchTo: vi.fn() }
      })
      mountAt("/project/p0", <Navbar navRoutes={[]} />)
      expect(screen.queryByRole("link", { name: "NATA" })).toBeNull()
      expect(screen.queryByRole("button", { name: "Close project" })).toBeNull()
      expect(screen.getByRole("button", { name: "Project menu" })).toHaveTextContent("Bookparty")
      const filter = screen.getByRole("button", { name: "Filter" })
      expect(filter).toHaveAttribute("aria-pressed", "false")
      await userEvent.click(filter)
      expect(useViewMode.getState().filterOpen).toBe(true)
      expect(filter).toHaveAttribute("aria-expanded", "true")
      await userEvent.click(filter)
      expect(useViewMode.getState().filterOpen).toBe(false)
      act(() => useViewMode.getState().setFilterCount(2))
      expect(screen.getByRole("button", { name: "Filter" })).toHaveAttribute("aria-pressed", "true")
      // A dot on the button while a filter is on, gone when none is.
      expect(document.querySelector('[data-slot="filter-dot"]')).not.toBeNull()
      act(() => useViewMode.getState().setFilterCount(0))
      expect(document.querySelector('[data-slot="filter-dot"]')).toBeNull()
      useViewMode.setState({ filterCount: 0 })
    })

    it("offers Rename, Switch (the other recent projects) and Close in the project menu", async () => {
      const close = vi.fn()
      const rename = vi.fn()
      const switchTo = vi.fn()
      useProjectStore.setState({ name: "Bookparty", close, actions: { id: "p0", rename, switchTo } })
      const user = userEvent.setup()
      mountAt("/project/p0", <Navbar navRoutes={[]} />)

      await user.click(screen.getByRole("button", { name: "Project menu" }))
      await openSwitch(user)
      expect(await screen.findByRole("menuitem", { name: "Trip" })).toBeInTheDocument()
      expect(screen.queryByRole("menuitem", { name: "Bookparty" })).toBeNull()
      await user.click(screen.getByRole("menuitem", { name: "Wedding" }))
      expect(switchTo).toHaveBeenCalledWith("p2")

      await user.click(screen.getByRole("button", { name: "Project menu" }))
      await user.click(await screen.findByRole("menuitem", { name: "Rename project…" }))
      const field = await screen.findByRole("textbox")
      await user.clear(field)
      await user.type(field, "Birthday{Enter}")
      expect(rename).toHaveBeenCalledWith("Birthday")

      await user.click(screen.getByRole("button", { name: "Project menu" }))
      await user.click(await screen.findByRole("menuitem", { name: "Close project" }))
      expect(close).toHaveBeenCalledTimes(1)
    })

    it("says there are no other projects when the recent list holds only this one", async () => {
      records.delete("p1")
      records.delete("p2")
      useProjectStore.setState({
        name: "Bookparty",
        close: vi.fn(),
        actions: { id: "p0", rename: vi.fn(), switchTo: vi.fn() }
      })
      const user = userEvent.setup()
      mountAt("/project/p0", <Navbar navRoutes={[]} />)
      await user.click(screen.getByRole("button", { name: "Project menu" }))
      await openSwitch(user)
      expect(await screen.findByRole("menuitem", { name: "No other projects" })).toHaveAttribute(
        "aria-disabled",
        "true"
      )
    })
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
