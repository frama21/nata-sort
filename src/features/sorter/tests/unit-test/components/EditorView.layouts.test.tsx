import { NO_FILTER } from "@/core/session"
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "bun:test"

import { stubGetter, stubGlobal } from "@/test/globals"
import { makeFs, makePhoto, stubWidth } from "@/test/sorter-views-fakes"
import { waitUntil } from "@/test/wait"
import { useProjectStore } from "@/shared/stores/project.store"
import { useViewMode } from "@/shared/stores/view-mode.store"

import { EditorView } from "../../../components/EditorView"
import type { FileSystemHook } from "../../../types/file-system.types"
import type { SortFolder } from "@/core/project"

stubGlobal(
  "URL",
  Object.assign(URL, { createObjectURL: (f: File) => `blob:${f.name}`, revokeObjectURL: () => {} })
)

const photos = [makePhoto("a.jpg"), makePhoto("b.jpg"), makePhoto("c.jpg")]
const folders = [
  { id: "f1", name: "Keep", shortcut: "k", color: "bg-folder-1", createdAt: 1, dirHandle: null },
  { id: "f2", name: "Trash", shortcut: null, color: "bg-folder-2", createdAt: 2, dirHandle: null }
] as SortFolder[]

/** An open project of three photos; `over` replaces parts of the session. */
const session = (over: Partial<FileSystemHook> = {}) => {
  const current = over.photos?.[over.currentIndex ?? 0] ?? photos[over.currentIndex ?? 0]
  return makeFs({
    photos,
    visible: [0, 1, 2],
    folders,
    getCurrentPhoto: vi.fn(() => current),
    getFolderMeta: vi.fn(id => (id ? { name: "Keep", color: "bg-folder-1" } : null)),
    ...over
  })
}

const setup = (over: Partial<FileSystemHook> = {}, px: number | null = 1280, closing = false) => {
  stubWidth(px)
  const fs = session(over)
  const view = render(<EditorView fs={fs} closing={closing} />)
  return { fs, ...view }
}

beforeEach(() => {
  useViewMode.setState({ viewMode: "single", detailsOpen: false, filmstripOpen: true })
  useProjectStore.getState().clear()
  vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(() => Promise.resolve())
  // happy-dom lays nothing out: the virtualized strip and grid need a viewport size to render items.
  stubGetter(HTMLElement.prototype, "clientWidth", () => 800)
  stubGetter(HTMLElement.prototype, "clientHeight", () => 600)
})

describe("EditorView: phone", () => {
  it("has no side panels, only the action bar", () => {
    setup({}, null)
    expect(screen.queryByRole("navigation", { name: "Sort folders" })).toBeNull()
    expect(screen.queryByRole("complementary")).toBeNull()
    expect(screen.getByRole("navigation", { name: "Actions" })).toBeInTheDocument()
  })

  it("marks the photo in view with icon rows above the strip, since no catalog panel is beside it", () => {
    const { fs } = setup({}, 400)
    const bar = within(screen.getByRole("toolbar", { name: "Catalog" }))
    fireEvent.click(bar.getByRole("radio", { name: "4 stars" }))
    expect(fs.applyCatalogAction).toHaveBeenCalledWith({ kind: "rating", value: 4 })
    fireEvent.click(bar.getByRole("radio", { name: "Picked" }))
    expect(fs.applyCatalogAction).toHaveBeenLastCalledWith({ kind: "flag", value: "pick" })
    expect(screen.queryByRole("toolbar", { name: "Filter" })).toBeNull()
  })

  it("lays the marks over the photo's lower edge and hides them and the strip (giving the photo their room) while the photo is zoomed", () => {
    setup({}, 400)
    const overlay = document.querySelector<HTMLElement>("[data-slot=viewer-overlay]")!
    expect(within(overlay).getByRole("toolbar", { name: "Catalog" })).toBeInTheDocument()
    const strip = () => screen.getByRole("listbox").closest<HTMLElement>("[class*=border-t]")!
    expect(strip().className).not.toContain("hidden")
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
    expect(overlay.className).toContain("opacity-0")
    expect(strip().className).toContain("hidden")
    expect(document.querySelector("[data-slot=filmstrip-toggle]")!.parentElement!.className).toContain("hidden")
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }))
    expect(strip().className).not.toContain("hidden")
  })

  it("shows the filter's count and Reset in the single view while a grid filter narrows it", () => {
    const { fs } = setup({ visible: [0, 1] }, 400)
    fireEvent.click(screen.getByRole("button", { name: "Reset" }))
    expect(fs.setFilter).toHaveBeenCalled()
  })

  it("in the grid shows only the filter's count and Reset while a filter narrows it (the filter itself is the top bar's)", () => {
    useViewMode.setState({ viewMode: "grid" })
    const { fs } = setup({ filter: { ...NO_FILTER, rating: 3 }, visible: [0] }, 400)
    expect(screen.queryByRole("toolbar", { name: "Filter" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Reset" }))
    expect(fs.setFilter).toHaveBeenCalledWith(NO_FILTER)
  })

  it("in the grid shows no marks or folder buttons until photos are selected, then a dock with both", () => {
    useViewMode.setState({ viewMode: "grid" })
    const { unmount } = setup({}, 400)
    expect(document.querySelector("[data-slot=selection-dock]")).toBeNull()
    unmount() // leaving the editor returns to the single view
    useViewMode.setState({ viewMode: "grid" })
    const { fs } = setup({ selectedKeys: new Set(["b.jpg"]) }, 400)
    const dock = within(document.querySelector<HTMLElement>("[data-slot=selection-dock]")!)
    fireEvent.click(dock.getByRole("radio", { name: "2 stars" }))
    expect(fs.applyCatalogAction).toHaveBeenCalledWith({ kind: "rating", value: 2 })
    fireEvent.click(dock.getByRole("button", { name: "Sort to Keep" }))
    expect(fs.batchAssignToFolder).toHaveBeenCalledWith("f1")
  })

  it("steps and switches the view from the action bar", () => {
    const { fs } = setup({ currentIndex: 1 }, null)
    const bar = within(screen.getByRole("navigation", { name: "Actions" }))
    fireEvent.click(bar.getByRole("button", { name: "Previous" }))
    fireEvent.click(bar.getByRole("button", { name: "Next" }))
    expect(fs.navigatePhoto).toHaveBeenNthCalledWith(1, "prev")
    expect(fs.navigatePhoto).toHaveBeenNthCalledWith(2, "next")
    fireEvent.click(bar.getByRole("button", { name: "Grid" }))
    expect(useViewMode.getState().viewMode).toBe("grid")
    fireEvent.click(bar.getByRole("button", { name: "Single" }))
    expect(useViewMode.getState().viewMode).toBe("single")
  })

  it("sorts in one tap to a folder", () => {
    const { fs } = setup({}, null)
    fireEvent.click(screen.getByRole("button", { name: "Sort to Trash" }))
    expect(fs.assignPhotoToFolder).toHaveBeenCalledWith(0, "f2")
  })

  it("shows the filmstrip and the folder row together, the strip above the folders, the handle above the strip", () => {
    setup({}, null)
    const handle = screen.getByRole("button", { name: "Hide filmstrip" })
    const strip = screen.getByRole("listbox", { name: "Photo filmstrip" })
    const row = document.querySelector("[data-slot=one-tap-sort]")!
    const before = Node.DOCUMENT_POSITION_FOLLOWING
    expect(handle.compareDocumentPosition(strip) & before).toBeTruthy()
    expect(strip.compareDocumentPosition(row) & before).toBeTruthy()
  })

  it("hides and shows the filmstrip from its handle, leaving the folder row in place", () => {
    setup({}, null)
    fireEvent.click(screen.getByRole("button", { name: "Hide filmstrip" }))
    expect(screen.queryByRole("listbox", { name: "Photo filmstrip" })).toBeNull()
    expect(screen.getByRole("button", { name: "Sort to Keep" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Show filmstrip" })).toHaveAttribute("aria-expanded", "false")
    fireEvent.click(screen.getByRole("button", { name: "Show filmstrip" }))
    expect(screen.getByRole("listbox", { name: "Photo filmstrip" })).toBeInTheDocument()
  })

  it("opens and closes the folders sheet from the Sort button", async () => {
    setup({}, null)
    const bar = within(screen.getByRole("navigation", { name: "Actions" }))
    expect(screen.queryByRole("dialog", { name: "Sort folders" })).toBeNull()
    fireEvent.click(bar.getByRole("button", { name: "Sort" }))
    expect(screen.getByRole("dialog", { name: "Sort folders" })).toBeInTheDocument()
    fireEvent.click(bar.getByRole("button", { name: "Sort" }))
    await waitUntil(() => expect(screen.queryByRole("dialog", { name: "Sort folders" })).toBeNull())
  })

  it("opens the details sheet from the store and closes it with Escape", () => {
    setup({}, null)
    act(() => useViewMode.getState().setDetailsOpen(true))
    expect(screen.getByRole("dialog", { name: "Photo details" })).toBeInTheDocument()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" })
    expect(useViewMode.getState().detailsOpen).toBe(false)
  })

  it("acts on the selection from the selection bar in the grid", () => {
    useViewMode.setState({ viewMode: "grid" })
    const { fs } = setup({ selectedKeys: new Set(["b.jpg"]) }, null)
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(fs.clearSelection).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: "Sort to Keep" }))
    expect(fs.batchAssignToFolder).toHaveBeenCalledWith("f1")
  })
})

describe("EditorView: mid layout", () => {
  it("has no filmstrip handle: the strip always shows", () => {
    setup({}, 800)
    expect(screen.queryByRole("button", { name: "Hide filmstrip" })).toBeNull()
    expect(screen.getByRole("listbox", { name: "Photo filmstrip" })).toBeInTheDocument()
  })

  it("floats the details over the canvas, and Escape closes them", () => {
    const { fs } = setup({}, 800)
    expect(screen.queryByRole("complementary")).toBeNull()
    act(() => useViewMode.getState().setDetailsOpen(true))
    const panel = screen.getByRole("complementary", { name: "Photo details" })
    expect(panel.className).toContain("absolute")
    expect(screen.getByRole("navigation", { name: "Sort folders" })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: "Escape" })
    expect(useViewMode.getState().detailsOpen).toBe(false)
    expect(fs.getCurrentPhoto).toHaveBeenCalled()
  })

  it("leaves Escape to an open modal", () => {
    setup({}, 800)
    act(() => useViewMode.getState().setDetailsOpen(true))
    const modal = document.body.appendChild(document.createElement("div"))
    modal.dataset.modal = "true"
    fireEvent.keyDown(modal.appendChild(document.createElement("button")), { key: "Escape" })
    expect(useViewMode.getState().detailsOpen).toBe(true)
  })
})

describe("EditorView: dialogs", () => {
  it("asks which file an ambiguous catalog entry is, and passes the answer on", async () => {
    const { fs } = setup({
      catalogAmbiguities: [
        {
          id: "e1",
          path: "a.jpg",
          candidates: [
            { path: "x/a.jpg", size: 10, modified: 1_700_000_000_000 },
            { path: "y/a.jpg", size: 20, modified: 1_700_000_000_000 }
          ]
        }
      ]
    })
    fireEvent.click(await screen.findByRole("radio", { name: /y\/a\.jpg/ }))
    fireEvent.click(screen.getByRole("button", { name: "Use this file" }))
    expect(fs.resolveCatalogAmbiguity).toHaveBeenCalledWith("e1", "y/a.jpg")
    fireEvent.click(screen.getByRole("button", { name: "Decide later" }))
    expect(fs.deferCatalogAmbiguities).toHaveBeenCalled()
  })

  const plan = { renames: [], removed: [], adds: [{ folderId: "f1", fileId: "i", path: "a.jpg" }], removals: [] }

  it("requires the collection changes of another app, and closes the project when declined", async () => {
    const close = vi.fn()
    useProjectStore.getState().open("Holiday", close)
    const { fs } = setup({ collectionPlan: plan })
    fireEvent.click(await screen.findByRole("button", { name: "Apply 1 change" }))
    expect(fs.applyCollectionChanges).toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Close project" }))
    expect(close).toHaveBeenCalled()
  })

  it("asks about the collections only after the ambiguities, and not while closing", () => {
    const ambiguity = { id: "e1", path: "a.jpg", candidates: [{ path: "x/a.jpg", size: 1, modified: 1 }] }
    const { unmount } = setup({ collectionPlan: plan, catalogAmbiguities: [ambiguity] })
    expect(screen.queryByText("Changes from another app")).toBeNull()
    unmount()
    setup({ collectionPlan: plan }, 1280, true)
    expect(screen.queryByText("Changes from another app")).toBeNull()
  })
})
