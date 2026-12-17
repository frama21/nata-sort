import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { CollectionSyncDialog } from "../../../components/CollectionSyncDialog"
import type { CollectionPlan } from "../../../utils/catalog-collections.utils"

const folders = [
  { id: "f1", name: "Keep" },
  { id: "f2", name: "Gone" },
  { id: "f3", name: "Old" },
  { id: "f4", name: "Busy" },
  { id: "f5", name: "Bad" },
  { id: "f6", name: "Quiet" }
]
const plan: CollectionPlan = {
  renames: [
    { folderId: "f1", from: "Keep", to: "Best", conflict: null },
    { folderId: "f3", from: "Old", to: "Busy", conflict: "exists" },
    { folderId: "f5", from: "Bad", to: "a/b", conflict: "contains a slash" }
  ],
  removed: [{ folderId: "f2", name: "Gone" }],
  adds: [
    { folderId: "f1", fileId: "x", path: "a.jpg" },
    { folderId: "f1", fileId: "y", path: "b.jpg" },
    { folderId: "f4", fileId: "z", path: "c.jpg" }
  ],
  removals: [{ folderId: "f4", fileId: "w", path: "Busy/d.jpg" }]
}

const setup = (p: CollectionPlan | null, mode: "copy" | "cut" = "copy") => {
  const props = { onApply: vi.fn(), onClose: vi.fn() }
  render(<CollectionSyncDialog plan={p} folders={folders} mode={mode} {...props} />)
  return { props, user: userEvent.setup() }
}

describe("CollectionSyncDialog", () => {
  it("stays closed without a plan", () => {
    setup(null)
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("lists what applying does to each folder", async () => {
    setup(plan)
    const items = (await screen.findAllByRole("listitem")).map(li => li.textContent)
    expect(items).toEqual([
      "Keep → BestRename the folder",
      "Best2 photos to copy in",
      "GoneRemove from the sort folders (the folder stays on disk)",
      "Old → BusyCannot rename: a folder with this name exists",
      "Busy1 photo to copy in, 1 to take out",
      "Bad → a/bCannot rename: contains a slash"
    ])
  })

  it("says 'move in' in cut mode and counts the changes on the button", async () => {
    const { props, user } = setup(plan, "cut")
    expect(await screen.findByText("2 photos to move in")).toBeInTheDocument()
    // 1 rename + 1 removed + 3 adds + 1 removal (the two conflicts do not count)
    await user.click(screen.getByRole("button", { name: "Apply 6 changes" }))
    expect(props.onApply).toHaveBeenCalledOnce()
  })

  it("offers 'Continue' when only blocked renames are left, and closing leaves", async () => {
    const blocked: CollectionPlan = {
      renames: [{ folderId: "f3", from: "Old", to: "Busy", conflict: "exists" }],
      removed: [],
      adds: [],
      removals: []
    }
    const { props, user } = setup(blocked)
    await user.click(await screen.findByRole("button", { name: "Continue" }))
    expect(props.onApply).toHaveBeenCalledOnce()
    await user.click(screen.getByRole("button", { name: "Close" }))
    expect(props.onClose).toHaveBeenCalledOnce()
  })

  it("Escape closes the project", async () => {
    const { props, user } = setup(plan)
    await screen.findByRole("dialog")
    await user.keyboard("{Escape}")
    expect(props.onClose).toHaveBeenCalledOnce()
  })
})
