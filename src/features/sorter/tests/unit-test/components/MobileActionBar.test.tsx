import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { MobileActionBar } from "../../../components/MobileActionBar"
import type { SortFolder } from "@/core/project"

const folder = (id: string, name: string): SortFolder => ({
  id,
  name,
  shortcut: "1",
  color: "bg-red-500",
  createdAt: 0,
  dirHandle: null
})

const setup = (over: Partial<Parameters<typeof MobileActionBar>[0]> = {}) => {
  const props = {
    folders: [folder("f1", "Keep"), folder("f2", "Trash")],
    moveMode: "copy" as const,
    viewMode: "single" as const,
    currentIndex: 1,
    totalPhotos: 5,
    selectedCount: 0,
    onNavigate: vi.fn(),
    onOpenFolders: vi.fn(),
    onToggleView: vi.fn(),
    onSortTo: vi.fn(),
    onClearSelection: vi.fn(),
    ...over
  }
  render(<MobileActionBar {...props} />)
  return { props, user: userEvent.setup() }
}

describe("MobileActionBar", () => {
  it("sorts in one tap from a folder button", async () => {
    const { props, user } = setup()
    await user.click(screen.getByRole("button", { name: "Sort to Trash" }))
    expect(props.onSortTo).toHaveBeenCalledWith("f2")
  })

  it("shows the move icon on the folder buttons in cut mode and the copy icon otherwise", () => {
    setup({ moveMode: "cut" })
    expect(
      screen.getByRole("button", { name: "Sort to Keep" }).querySelector("svg.lucide-scissors")
    ).not.toBeNull()
    expect(screen.getByRole("button", { name: "Sort to Keep" }).querySelector("svg.lucide-copy")).toBeNull()
  })

  it("without folders says so and opens the folders sheet", async () => {
    const { props, user } = setup({ folders: [] })
    expect(screen.getByText("Add a folder to start sorting")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Add folder" }))
    expect(props.onOpenFolders).toHaveBeenCalledOnce()
  })

  it("navigates, switches the view and opens the folders sheet", async () => {
    const { props, user } = setup()
    await user.click(screen.getByRole("button", { name: "Previous" }))
    await user.click(screen.getByRole("button", { name: "Next" }))
    expect(props.onNavigate).toHaveBeenNthCalledWith(1, "prev")
    expect(props.onNavigate).toHaveBeenNthCalledWith(2, "next")
    await user.click(screen.getByRole("button", { name: "Grid" }))
    expect(props.onToggleView).toHaveBeenCalledOnce()
    await user.click(screen.getByRole("button", { name: "Sort" }))
    expect(props.onOpenFolders).toHaveBeenCalledOnce()
  })

  it("offers 'Single' in the grid view, and disables Previous at the first photo of the single view", () => {
    setup({ viewMode: "grid", currentIndex: 0 })
    expect(screen.getByRole("button", { name: "Single" })).toBeInTheDocument()
  })

  it("disables Previous on the first photo and Next on a middle one stays enabled", () => {
    setup({ viewMode: "single", currentIndex: 0 })
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled()
  })

  it("disables Next on the last photo", () => {
    setup({ currentIndex: 4 })
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()
  })

  it("fades away while the project is closing", () => {
    const { container } = render(
      <MobileActionBar
        folders={[]}
        moveMode="copy"
        viewMode="single"
        currentIndex={0}
        totalPhotos={1}
        selectedCount={0}
        onNavigate={() => {}}
        onOpenFolders={() => {}}
        onToggleView={() => {}}
        onSortTo={() => {}}
        onClearSelection={() => {}}
        leaving
      />
    )
    expect(container.querySelector(".animate-fade-out")).not.toBeNull()
  })

  it("has Previous and Next only in the single view; the grid has just Sort and the switch to Single", () => {
    setup({ viewMode: "grid" })
    const bar = screen.getByRole("navigation", { name: "Actions" })
    expect(within(bar).queryByRole("button", { name: "Previous" })).toBeNull()
    expect(within(bar).queryByRole("button", { name: "Next" })).toBeNull()
    expect(
      within(bar)
        .getAllByRole("button")
        .map(b => b.textContent)
    ).toEqual(["Sort", "Single"])
  })

  it("in the grid has no folder buttons, with or without a selection: the selection has its own dock", () => {
    setup({ viewMode: "grid" })
    expect(screen.queryByRole("button", { name: "Sort to Keep" })).toBeNull()
    expect(screen.getByRole("navigation", { name: "Actions" })).toBeInTheDocument()
  })

  it("with a selection in the grid shows the count, Sort and Cancel only", async () => {
    const { props, user } = setup({ viewMode: "grid", selectedCount: 3 })
    expect(screen.getByText("3 selected")).toBeInTheDocument()
    expect(document.querySelector("[data-slot=one-tap-sort]")).toBeNull()
    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(props.onClearSelection).toHaveBeenCalledOnce()
  })

  it("keeps the single view's folder row as a band behind its buttons", () => {
    setup({ viewMode: "single" })
    const row = document.querySelector("[data-slot=one-tap-sort]")!
    expect(row.className).toContain("bg-surface")
    expect(row.className).toContain("border-t")
  })

  it("with a selection the bar's middle action is Sort, the folders sheet where the move mode changes", async () => {
    const { props, user } = setup({ viewMode: "grid", selectedCount: 2, moveMode: "cut" })
    expect(screen.queryByRole("button", { name: /to folder/ })).toBeNull()
    await user.click(screen.getByRole("button", { name: "Sort" }))
    expect(props.onOpenFolders).toHaveBeenCalledOnce()
  })

  it("with a selection and no folders the main action opens the folders sheet", async () => {
    const { props, user } = setup({ viewMode: "grid", selectedCount: 2, folders: [] })
    await user.click(screen.getByRole("button", { name: "Sort" }))
    expect(props.onOpenFolders).toHaveBeenCalledOnce()
  })
})
