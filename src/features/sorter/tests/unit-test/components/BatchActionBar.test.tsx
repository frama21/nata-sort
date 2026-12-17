import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { BatchActionBar } from "../../../components/BatchActionBar"
import type { SortFolder } from "../../../types/sorter.types"

const folders = [
  { id: "f1", name: "Keep", shortcut: "1", color: "bg-folder-1", createdAt: 1, dirHandle: null },
  { id: "f2", name: "Trash", shortcut: null, color: "bg-folder-2", createdAt: 2, dirHandle: null }
] as SortFolder[]

describe("BatchActionBar (SelectionBar)", () => {
  it("shows nothing without a selection", () => {
    const { container } = render(
      <BatchActionBar count={0} folders={folders} moveMode="copy" onAssignFolder={vi.fn()} onClear={vi.fn()} />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it("reads 'N selected', sorts the selection into a chosen folder, and clears", async () => {
    const user = userEvent.setup()
    const onAssignFolder = vi.fn()
    const onClear = vi.fn()
    render(
      <BatchActionBar
        count={3}
        folders={folders}
        moveMode="cut"
        onAssignFolder={onAssignFolder}
        onClear={onClear}
      />
    )
    expect(screen.getByText("3 selected")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Move to folder" }))
    await user.click(await screen.findByRole("menuitem", { name: /Keep/ }))
    expect(onAssignFolder).toHaveBeenCalledWith("f1")

    await user.click(screen.getByRole("button", { name: "Clear selection" }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it("asks for a folder when there is none", () => {
    render(<BatchActionBar count={1} folders={[]} moveMode="copy" onAssignFolder={vi.fn()} onClear={vi.fn()} />)
    expect(screen.getByText("Create a folder to sort into")).toBeInTheDocument()
  })
})
