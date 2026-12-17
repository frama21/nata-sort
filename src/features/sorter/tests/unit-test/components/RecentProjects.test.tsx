import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"
import { stubGetter } from "@/test/globals"
import { waitUntil } from "@/test/wait"
import { mockModule } from "@/test/mock-module"
import type { RecentProject } from "../../../services/recent-projects.service"

const project = { id: "p1", name: "Holiday", photoCount: 3, updatedAt: Date.now() } as RecentProject
let projects = [project]

// The mock goes in before the component (which imports the service) is loaded.
await mockModule("@/features/sorter/services/recent-projects.service", () => ({
  listRecentProjects: async () => projects,
  removeRecentProject: async (id: string) => {
    projects = projects.filter(p => p.id !== id)
  },
  renameRecentProject: vi.fn(async (id: string, name: string) => ({ ...project, id, name, renamed: true }))
}))
const { RecentProjects } = await import("../../../components/RecentProjects")
const { renameRecentProject } = await import("../../../services/recent-projects.service")

describe("RecentProjects ⋮ menu", () => {
  it("renames a project: Rename project above Remove, a name field, and the new name in the list", async () => {
    const user = userEvent.setup()
    render(<RecentProjects disabled={false} onOpen={() => {}} />)
    await user.click(await screen.findByRole("button", { name: "Actions for Holiday" }))
    const items = screen.getAllByRole("menuitem").map(item => item.textContent)
    expect(items).toEqual(["Rename project", "Remove from recent"])
    await user.click(screen.getByRole("menuitem", { name: "Rename project" }))
    const field = await screen.findByRole("textbox", { name: "Project name" })
    expect(field).toHaveValue("Holiday")
    await user.clear(field)
    await user.type(field, "Bali 2026{Enter}")
    expect(renameRecentProject).toHaveBeenCalledWith("p1", "Bali 2026")
    expect(await screen.findByText("Bali 2026")).toBeInTheDocument()
  })

  it("removes a project from the list", async () => {
    projects = [project, { ...project, id: "p2", name: "Wedding" }]
    const user = userEvent.setup()
    render(<RecentProjects disabled={false} onOpen={() => {}} />)
    await user.click(await screen.findByRole("button", { name: "Actions for Wedding" }))
    await user.click(await screen.findByRole("menuitem", { name: "Remove from recent" }))
    await waitUntil(() => expect(screen.queryByText("Wedding")).toBeNull())
    expect(screen.getByText("Holiday")).toBeInTheDocument()
    projects = [project]
  })

  it("opens a project, and disables the rows while another one is opening", async () => {
    const onOpen = vi.fn()
    const view = render(<RecentProjects disabled={false} onOpen={onOpen} />)
    await userEvent.click(await screen.findByRole("button", { name: /^Holiday/ }))
    expect(onOpen).toHaveBeenCalledWith("p1")
    view.rerender(<RecentProjects disabled onOpen={onOpen} />)
    expect(screen.getByRole("button", { name: /^Holiday/ })).toBeDisabled()
  })

  it("renders nothing without recent projects", async () => {
    projects = []
    const { container } = render(<RecentProjects disabled={false} onOpen={() => {}} />)
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(container).toBeEmptyDOMElement()
    projects = [project]
  })

  it("a long list scrolls inside five rows and only renders the rows in view", async () => {
    projects = Array.from({ length: 30 }, (_, i) => ({ ...project, id: `p${i}`, name: `Trip ${i}` }))
    // happy-dom lays nothing out: give the scroll box its 5 x 56 px so the virtualizer has a window.
    stubGetter(HTMLElement.prototype, "clientHeight", () => 280)
    stubGetter(HTMLElement.prototype, "clientWidth", () => 400)
    const onOpen = vi.fn()
    render(<RecentProjects disabled={false} onOpen={onOpen} />)
    expect(await screen.findByText("Trip 0")).toBeInTheDocument()
    const rows = screen.getAllByRole("listitem")
    expect(rows.length).toBeLessThan(30)
    expect(screen.queryByText("Trip 29")).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: /^Trip 1\b/ }))
    expect(onOpen).toHaveBeenCalledWith("p1")
    projects = [project]
  })
})
