import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "bun:test"

import { stubGetter, stubGlobal } from "@/test/globals"
import { makeFs, makePhoto, stubWidth } from "@/test/sorter-views-fakes"
import { useProjectStore } from "@/shared/stores/project.store"
import { useViewMode } from "@/shared/stores/view-mode.store"

import { EditorView } from "../../../components/EditorView"
import type { FileSystemHook } from "../../../types/file-system.types"
import type { SortFolder } from "@/core/project"
import { NO_FILTER } from "@/core/session"
import { photoUrl } from "../../../utils/photo-url.utils"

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
  useViewMode.setState({ viewMode: "single", detailsOpen: false })
  useProjectStore.getState().clear()
  vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(() => Promise.resolve())
  // happy-dom lays nothing out: the virtualized strip and grid need a viewport size to render items.
  stubGetter(HTMLElement.prototype, "clientWidth", () => 800)
  stubGetter(HTMLElement.prototype, "clientHeight", () => 600)
})

describe("EditorView: photos prepared around the current one", () => {
  const five = ["a", "b", "c", "d", "e"].map(n => makePhoto(`${n}.jpg`))
  /** The photos the viewer decodes ahead, in the order it starts them. */
  const warmed = async (over: Partial<FileSystemHook>) => {
    const srcs: string[] = []
    vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(function (this: HTMLImageElement) {
      srcs.push(this.getAttribute("src")!.replace("blob:", ""))
      return Promise.resolve()
    })
    setup({ photos: five, ...over })
    await act(() => new Promise<void>(resolve => setImmediate(resolve)))
    return srcs
  }

  it("goes next, previous, then further ahead when facing forward", async () => {
    expect(await warmed({ currentIndex: 1, visible: [0, 1, 2, 3, 4] })).toEqual([
      "c.jpg",
      "a.jpg",
      "d.jpg",
      "e.jpg"
    ])
  })

  it("looks only one ahead for big photos, whose decoded size would only make the decodes fight", async () => {
    const big = ["a", "b", "c", "d", "e"].map(n => makePhoto(`${n}.jpg`, "standard", { megapixels: 24 }))
    expect(await warmed({ photos: big, currentIndex: 1, visible: [0, 1, 2, 3, 4] })).toEqual(["c.jpg", "a.jpg"])
  })

  it("goes previous, next, then further back when facing backward", async () => {
    expect(await warmed({ currentIndex: 3, navDirection: "backward", visible: [0, 1, 2, 3, 4] })).toEqual([
      "c.jpg",
      "e.jpg",
      "b.jpg",
      "a.jpg"
    ])
  })

  it("follows the filter and leaves out videos and photos with no preview", async () => {
    const mixed = [five[0], makePhoto("v.mp4", "video"), five[2], makePhoto("r.nef", "raw"), five[4]]
    expect(await warmed({ photos: mixed, currentIndex: 0, visible: [0, 1, 2, 3, 4] })).toEqual(["c.jpg"])
    expect(await warmed({ currentIndex: 0, visible: [0, 3, 4] })).toEqual(["d.jpg", "e.jpg"])
  })
})

describe("EditorView: preview URLs of photos outside the window", () => {
  const many = Array.from({ length: 60 }, (_, i) => makePhoto(`p${i}.jpg`))
  const all = many.map((_, i) => i)

  it("lets go of the ones outside the window and the filmstrip, keeps what is on screen, and again when the window moves", () => {
    let n = 0
    vi.spyOn(URL, "createObjectURL").mockImplementation(f => `blob:${(f as File).name}#${n++}`)
    const far1 = photoUrl(many[40]) // from an earlier look; far from photo 0
    const strip = photoUrl(many[10]) // a filmstrip cell next to photo 0
    const { rerender, fs } = setup({ photos: many, currentIndex: 0, visible: all })
    expect(photoUrl(many[40])).not.toBe(far1) // let go: a new URL had to be made
    expect(photoUrl(many[10])).toBe(strip) // kept
    const a1 = (screen.getByAltText("p0.jpg") as HTMLImageElement).getAttribute("src")
    expect(photoUrl(many[0])).toBe(a1)
    // The same window again changes nothing.
    rerender(<EditorView fs={fs} />)
    expect(photoUrl(many[0])).toBe(a1)
    // Moving to photo 30: photo 0 is far away now, photo 20 is a strip cell.
    const keep20 = photoUrl(many[20])
    rerender(<EditorView fs={session({ photos: many, currentIndex: 30, visible: all })} />)
    expect(photoUrl(many[20])).toBe(keep20)
    expect(photoUrl(many[0])).not.toBe(a1)
  })

  it("keeps only the window when the photo in view is hidden by the filter", () => {
    let n = 0
    vi.spyOn(URL, "createObjectURL").mockImplementation(f => `blob:${(f as File).name}#${n++}`)
    const far = photoUrl(many[40])
    const near = photoUrl(many[2]) // the one before the current photo is in the window
    setup({ photos: many, currentIndex: 5, visible: [0, 1, 2], getCurrentPhoto: vi.fn(() => many[5]) })
    expect(photoUrl(many[40])).not.toBe(far)
    expect(photoUrl(many[2])).toBe(near)
  })
})

describe("EditorView: thumbnail while a photo loads", () => {
  const raws = [makePhoto("r1.nef", "raw"), makePhoto("r2.nef", "raw"), makePhoto("r3.nef", "raw")]
  const thumbs = new Map([
    ["r1.nef", "blob:t1"],
    ["r2.nef", "blob:t2"],
    ["r3.nef", "blob:t3"]
  ])
  const at = (currentIndex: number) =>
    session({
      photos: raws,
      visible: [0, 1, 2],
      currentIndex,
      getCurrentPhoto: vi.fn(() => raws[currentIndex]),
      rawThumbUrls: thumbs
    })

  it("shows the small thumbnail of the target after a far jump, not after a step", () => {
    const { rerender } = setup({
      photos: raws,
      visible: [0, 1, 2],
      currentIndex: 0,
      getCurrentPhoto: vi.fn(() => raws[0]),
      rawThumbUrls: thumbs
    })
    expect(document.querySelector("img.blur-md")).toBeNull() // opening: nothing to jump from
    rerender(<EditorView fs={at(1)} />) // one step
    expect(document.querySelector("img.blur-md")).toBeNull()
    rerender(<EditorView fs={at(0)} />)
    rerender(
      <EditorView
        fs={session({
          photos: raws,
          visible: [0, 1, 2],
          currentIndex: 2,
          getCurrentPhoto: vi.fn(() => raws[2]),
          rawThumbUrls: thumbs
        })}
      />
    ) // 0 -> 2
    expect(document.querySelector('img.blur-md[src="blob:t3"]')).not.toBeNull()
  })

  it("counts a move to or from a photo the filter hides as a jump", () => {
    const { rerender } = setup({
      photos: raws,
      visible: [0, 2],
      currentIndex: 0,
      getCurrentPhoto: vi.fn(() => raws[0]),
      rawThumbUrls: thumbs
    })
    rerender(
      <EditorView
        fs={session({
          photos: raws,
          visible: [0, 2],
          currentIndex: 1,
          getCurrentPhoto: vi.fn(() => raws[1]),
          rawThumbUrls: thumbs
        })}
      />
    )
    expect(document.querySelector('img.blur-md[src="blob:t2"]')).not.toBeNull()
  })

  it("has none for a photo that has no thumbnail yet", () => {
    const { rerender } = setup({
      photos: raws,
      visible: [0, 1, 2],
      currentIndex: 0,
      getCurrentPhoto: vi.fn(() => raws[0])
    })
    rerender(
      <EditorView
        fs={session({ photos: raws, visible: [0, 1, 2], currentIndex: 2, getCurrentPhoto: vi.fn(() => raws[2]) })}
      />
    )
    expect(document.querySelector("img.blur-md")).toBeNull()
  })
})

describe("EditorView: wide layout", () => {
  it("shows the folders, the photo and its details side by side", () => {
    const { fs } = setup()
    expect(screen.getByRole("navigation", { name: "Sort folders" })).toBeInTheDocument()
    expect(screen.getByRole("complementary", { name: "Photo details" })).toBeInTheDocument()
    expect(screen.getByAltText("a.jpg")).toBeInTheDocument()
    expect(screen.getByRole("listbox", { name: "Photo filmstrip" })).toBeInTheDocument()
    expect(fs.getCurrentFolder).toHaveBeenCalled()
  })

  it("repeats no rating, label or flag row under the photo: the left panel has them, and the filter is the grid's", () => {
    setup()
    expect(screen.queryByRole("toolbar", { name: "Filter" })).toBeNull()
    expect(screen.queryByRole("toolbar", { name: "Catalog" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull()
  })

  it("shows only the count and Reset under the photo while a filter set in the grid narrows the view", () => {
    const { fs } = setup({ visible: [0, 1], filter: { ...NO_FILTER, unsorted: true } })
    expect(screen.getByText("2 of 3")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Reset" }))
    expect(fs.setFilter).toHaveBeenCalledWith(NO_FILTER)
  })

  it("passes the metadata read lazily to the details panel", () => {
    setup({ metadataByKey: new Map([["a.jpg", { ...photos[0].metadata, cameraModel: "Z6" }]]) })
    expect(screen.getByText("Z6")).toBeInTheDocument()
  })

  it("counts the photos in each folder", () => {
    setup({ sortedPhotos: { "a.jpg": "f1", "b.jpg": "f1", "c.jpg": "f2" } })
    const panel = within(screen.getByRole("navigation", { name: "Sort folders" }))
    expect(panel.getByRole("button", { name: "Sort to Keep" })).toHaveTextContent("2")
  })

  it("announces the selection and tells when every photo is sorted", () => {
    setup({
      selectedKeys: new Set(["a.jpg", "b.jpg"]),
      sortedPhotos: { "a.jpg": "f1", "b.jpg": "f1", "c.jpg": "f2" }
    })
    expect(screen.getByText("All 3 photos are sorted")).toBeInTheDocument()
    expect(screen.getAllByText("2 selected").length).toBeGreaterThan(0)
  })

  it("shows the catalog marks panel for the current photo", () => {
    setup({ catalogMarks: new Map([["a.jpg", { rating: 4, colorLabel: null, flag: null }]]) })
    expect(screen.getByText("Catalog")).toBeInTheDocument()
  })

  it("shows the decoded preview of a RAW photo", () => {
    const raw = makePhoto("r.nef", "raw")
    setup({
      photos: [raw],
      visible: [0],
      getCurrentPhoto: vi.fn(() => raw),
      rawPreviewUrls: new Map([["r.nef", "blob:raw-preview"]])
    })
    expect(screen.getByAltText("r.nef").getAttribute("src")).toBe("blob:raw-preview")
  })

  it("tells a RAW whose preview failed", () => {
    const raw = makePhoto("r.nef", "raw")
    setup({
      photos: [raw],
      visible: [0],
      getCurrentPhoto: vi.fn(() => raw),
      rawFailedKeys: new Set(["r.nef"])
    })
    expect(screen.getByText("Preview unavailable")).toBeInTheDocument()
  })

  it("shows nothing to view when there is no current photo", () => {
    setup({ getCurrentPhoto: vi.fn(() => null) })
    expect(screen.getByText("No photo to display")).toBeInTheDocument()
    expect(screen.getByText("Select a photo to view its metadata")).toBeInTheDocument()
  })

  it("steps to the neighbours through the viewer, with the neighbours decoded ahead", () => {
    const decode = vi.spyOn(HTMLImageElement.prototype, "decode")
    const { fs } = setup({ currentIndex: 1 })
    expect(decode).toHaveBeenCalled()
    fireEvent.keyDown(window, { key: "ArrowRight" })
    expect(fs.navigatePhoto).toHaveBeenCalledWith("next")
  })

  it("does not decode a video or a missing neighbour ahead of time", () => {
    const decode = vi.spyOn(HTMLImageElement.prototype, "decode")
    const clip = makePhoto("m.mp4", "video")
    setup({ photos: [photos[0], clip], visible: [0, 1], currentIndex: 0, getCurrentPhoto: vi.fn(() => photos[0]) })
    expect(decode).not.toHaveBeenCalled()
  })

  it("sorts the current photo with a folder shortcut, and the whole selection when one is active", () => {
    const { fs, rerender } = setup()
    fireEvent.keyDown(window, { key: "K" })
    expect(fs.assignPhotoToFolder).toHaveBeenCalledWith(0, "f1")
    fireEvent.keyDown(window, { key: "q" })
    expect(fs.assignPhotoToFolder).toHaveBeenCalledTimes(1)

    const batch = session({ selectedKeys: new Set(["b.jpg"]) })
    rerender(<EditorView fs={batch} />)
    fireEvent.keyDown(window, { key: "k" })
    expect(batch.batchAssignToFolder).toHaveBeenCalledWith("f1")
    expect(batch.assignPhotoToFolder).not.toHaveBeenCalled()
  })

  it("applies a catalog shortcut", () => {
    const { fs } = setup()
    fireEvent.keyDown(window, { key: "p", code: "KeyP" })
    expect(fs.applyCatalogAction).toHaveBeenCalledWith({ kind: "flag", value: "pick" })
  })

  it("puts the photos back in view with the filter bar when none match", () => {
    const { fs } = setup({ visible: [] })
    expect(screen.getByText("No photos match")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }))
    expect(fs.setFilter).toHaveBeenCalledWith(NO_FILTER)
  })

  it("keeps the current photo in view when it is outside the filter", () => {
    setup({ visible: [1, 2], currentIndex: 0 })
    expect(screen.getByAltText("a.jpg")).toBeInTheDocument()
  })

  it("fades away and refuses clicks while the project closes", () => {
    const { container } = setup({}, 1280, true)
    const root = container.firstElementChild as HTMLElement
    expect(root.hasAttribute("inert")).toBe(true)
    expect(root.className).toContain("animate-fade-out")
  })

  it("returns to the single view and closes the details when it goes away", () => {
    const { unmount } = setup()
    act(() => useViewMode.setState({ viewMode: "grid", detailsOpen: true }))
    unmount()
    expect(useViewMode.getState().viewMode).toBe("single")
    expect(useViewMode.getState().detailsOpen).toBe(false)
  })
})

describe("EditorView: grid", () => {
  beforeEach(() => useViewMode.setState({ viewMode: "grid" }))

  it("shows the photos in a grid with the filter bar and the selection bar", () => {
    setup({ selectedKeys: new Set(["b.jpg"]) })
    expect(screen.queryByRole("listbox", { name: "Photo filmstrip" })).toBeNull()
    expect(screen.getByRole("button", { name: "a.jpg" })).toBeInTheDocument()
    expect(screen.getByRole("region", { name: /selected/ })).toBeInTheDocument()
  })

  it("opens a photo in the single view and maps a selection to the photo's index", () => {
    const { fs } = setup({ visible: [2, 0] })
    fireEvent.click(screen.getByRole("button", { name: "a.jpg" }))
    expect(fs.goToIndex).toHaveBeenCalledWith(0)
    expect(useViewMode.getState().viewMode).toBe("single")
  })

  it("toggles on a check and selects a range on shift", () => {
    const { fs } = setup({ visible: [2, 0] })
    fireEvent.click(screen.getByRole("button", { name: "Select c.jpg" }))
    expect(fs.toggleSelect).toHaveBeenCalledWith(2)
    fireEvent.click(screen.getByRole("button", { name: "Select a.jpg" }), { shiftKey: true })
    expect(fs.selectRangeTo).toHaveBeenCalledWith(0)
  })

  it("shows the no-match state in place of the grid", () => {
    setup({ visible: [] })
    expect(screen.getByText("No photos match")).toBeInTheDocument()
  })

  it("selects all with Ctrl+A and clears with Escape", () => {
    const { fs } = setup()
    fireEvent.keyDown(window, { key: "a", ctrlKey: true })
    fireEvent.keyDown(window, { key: "A", metaKey: true })
    expect(fs.toggleSelectAll).toHaveBeenCalledTimes(2)
    fireEvent.keyDown(window, { key: "Escape" })
    expect(fs.clearSelection).toHaveBeenCalledTimes(1)
  })

  it("leaves those keys alone while typing, inside a modal, or when already handled", () => {
    const { fs } = setup()
    const input = document.body.appendChild(document.createElement("input"))
    fireEvent.keyDown(input, { key: "a", ctrlKey: true })
    const modal = document.body.appendChild(document.createElement("div"))
    modal.dataset.modal = "true"
    fireEvent.keyDown(modal.appendChild(document.createElement("button")), { key: "Escape" })
    const handled = new KeyboardEvent("keydown", { key: "Escape", cancelable: true, bubbles: true })
    handled.preventDefault()
    window.dispatchEvent(handled)
    fireEvent.keyDown(window, { key: "b" })
    expect(fs.toggleSelectAll).not.toHaveBeenCalled()
    expect(fs.clearSelection).not.toHaveBeenCalled()
  })

  it("has no selection bar on a phone, where the action bar takes over", () => {
    setup({ selectedKeys: new Set(["b.jpg"]) }, null)
    expect(screen.queryByRole("region", { name: /selected/ })).toBeNull()
    expect(screen.getByRole("navigation", { name: "Actions for 1 selected photos" })).toBeInTheDocument()
  })
})
