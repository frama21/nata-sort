import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { SelectionDock } from "../../../components/EditorView/components"
import { type SortFolder } from "@/core/project"
import { NO_MARKS } from "@/core/catalog"

const folder = (id: string, name: string): SortFolder => ({
  id,
  name,
  shortcut: "1",
  color: "bg-folder-1",
  createdAt: 0,
  dirHandle: null
})

const setup = (over: Partial<Parameters<typeof SelectionDock>[0]> = {}) => {
  const props = {
    marks: NO_MARKS,
    writable: true,
    onMark: vi.fn(),
    folders: [folder("f1", "Keep"), folder("f2", "Trash")],
    moveMode: "copy" as const,
    onSortTo: vi.fn(),
    onOpenFolders: vi.fn(),
    ...over
  }
  render(<SelectionDock {...props} />)
  return { props, user: userEvent.setup() }
}

describe("SelectionDock", () => {
  it("puts the folder buttons on a dark panel and floats the marks above it with no background", () => {
    setup()
    const dock = document.querySelector("[data-slot=selection-dock]")!
    const marks = dock.querySelector("[data-slot=marks-bar]")!
    const floating = marks.parentElement!
    expect(floating.className).toContain("bottom-full")
    expect(floating.className).not.toContain("bg-")
    const panel = dock.querySelector("[data-slot=one-tap-sort]")!.parentElement!
    expect(panel.className).toContain("bg-surface")
  })

  it("marks and sorts what is selected, one action each", async () => {
    const { props, user } = setup()
    await user.click(screen.getByRole("radio", { name: "4 stars" }))
    expect(props.onMark).toHaveBeenCalledWith({ kind: "rating", value: 4 })
    await user.click(screen.getByRole("radio", { name: "Picked" }))
    expect(props.onMark).toHaveBeenLastCalledWith({ kind: "flag", value: "pick" })
    await user.click(screen.getByRole("button", { name: "Sort to Trash" }))
    expect(props.onSortTo).toHaveBeenCalledWith("f2")
  })

  it("shows the lead photo's marks", () => {
    setup({ marks: { rating: 2, colorLabel: "red", flag: "reject" } })
    expect(screen.getByRole("radio", { name: "2 stars" })).toHaveAttribute("aria-checked", "true")
    expect(screen.getByRole("radio", { name: "Rejected" })).toHaveAttribute("aria-checked", "true")
  })

  it("without folders offers to add one in the folders sheet", async () => {
    const { props, user } = setup({ folders: [] })
    await user.click(screen.getByRole("button", { name: "Add folder" }))
    expect(props.onOpenFolders).toHaveBeenCalledOnce()
  })
})
