import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"
import { recordStatuses, silenceConsole } from "@/test/sorter-hooks-fakes"
import { mockModule } from "@/test/mock-module"
import type { RecentProject } from "../../../services/recent-projects.service"

const project = (id: string, name: string) => ({ id, name, photoCount: 1, updatedAt: 1 }) as RecentProject

const service = {
  list: vi.fn(async () => [project("p1", "Holiday"), project("p2", "Work")]),
  remove: vi.fn(async (_id: string) => {}),
  rename: vi.fn(async (id: string, name: string): Promise<RecentProject | undefined> => ({
    ...project(id, name),
    renamed: true
  }))
}
await mockModule("@/features/sorter/services/recent-projects.service", () => ({
  listRecentProjects: () => service.list(),
  removeRecentProject: (id: string) => service.remove(id),
  renameRecentProject: (id: string, name: string) => service.rename(id, name)
}))
const { useRecentProjects } = await import("../../../hooks/useRecentProjects")

let statuses: ReturnType<typeof recordStatuses>
beforeEach(() => {
  statuses = recordStatuses()
  silenceConsole()
})
afterEach(() => statuses.stop())

const load = async () => {
  const view = renderHook(() => useRecentProjects())
  await act(async () => void (await new Promise(r => setTimeout(r, 0))))
  return view
}

describe("useRecentProjects", () => {
  it("lists the recent projects", async () => {
    const { result } = await load()
    expect(result.current.projects.map(p => p.name)).toEqual(["Holiday", "Work"])
  })

  it("does not set state after the screen was left", async () => {
    let release: (list: RecentProject[]) => void = () => {}
    service.list.mockImplementationOnce(() => new Promise(r => (release = r)))
    const view = renderHook(() => useRecentProjects())
    view.unmount()
    release([project("p1", "Late")])
    await new Promise(r => setTimeout(r, 0))
    expect(view.result.current.projects).toEqual([])
  })

  it("removes a project from the list and says so", async () => {
    const { result } = await load()
    await act(async () => result.current.remove("p1"))
    expect(service.remove).toHaveBeenCalledWith("p1")
    expect(result.current.projects.map(p => p.id)).toEqual(["p2"])
    expect(statuses.messages()).toContain("Removed from recent projects. Your files were not touched.")
  })

  it("keeps the list and says so when removing fails", async () => {
    const { result } = await load()
    service.remove.mockRejectedValueOnce(new Error("blocked"))
    await act(async () => result.current.remove("p1"))
    expect(result.current.projects).toHaveLength(2)
    expect(statuses.messages()).toContain("Could not remove the project from the list.")
  })

  it("renames a project", async () => {
    const { result } = await load()
    await act(async () => result.current.rename("p2", "Office"))
    expect(result.current.projects.map(p => p.name)).toEqual(["Holiday", "Office"])
    expect(statuses.messages()).toContain("Project renamed.")
  })

  it("leaves the list alone when the project is gone or the name is empty", async () => {
    const { result } = await load()
    service.rename.mockResolvedValueOnce(undefined)
    await act(async () => result.current.rename("p2", " "))
    expect(result.current.projects.map(p => p.name)).toEqual(["Holiday", "Work"])
    expect(statuses.messages()).not.toContain("Project renamed.")
  })

  it("says so when renaming fails", async () => {
    const { result } = await load()
    service.rename.mockRejectedValueOnce(new Error("blocked"))
    await act(async () => result.current.rename("p2", "Office"))
    expect(statuses.messages()).toContain("Could not rename the project.")
  })
})
