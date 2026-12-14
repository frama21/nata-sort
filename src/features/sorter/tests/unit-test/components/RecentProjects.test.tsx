import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { RecentProjects } from "../../../components/RecentProjects"
import { renameRecentProject, type RecentProject } from "../../../services/recent-projects.service"

const project = { id: "p1", name: "Holiday", photoCount: 3, updatedAt: Date.now() } as RecentProject

vi.mock("../../../services/recent-projects.service", () => ({
  listRecentProjects: vi.fn(async () => [project]),
  removeRecentProject: vi.fn(async () => {}),
  renameRecentProject: vi.fn(async (id: string, name: string) => ({ ...project, id, name, renamed: true }))
}))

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
})
