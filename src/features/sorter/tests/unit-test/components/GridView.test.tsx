import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "bun:test"

import { stubGetter, stubGlobal } from "@/test/globals"
import { makePhoto } from "@/test/sorter-views-fakes"

import { GridView } from "../../../components/GridView"
import type { Marks } from "../../../utils/catalog-marks.utils"

stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} }))

// happy-dom lays nothing out: give every element a size, or the virtualizer sees an empty viewport.
beforeEach(() => {
  stubGetter(HTMLElement.prototype, "clientWidth", () => 800)
  stubGetter(HTMLElement.prototype, "clientHeight", () => 600)
})

const photos = Array.from({ length: 6 }, (_, i) => makePhoto(`p${i}.jpg`))

const setup = (over: Partial<Parameters<typeof GridView>[0]> = {}) => {
  const props = {
    photos,
    currentIndex: 0,
    selectedKeys: new Set<string>(),
    sortedPhotos: {},
    rawPreviewUrls: new Map<string, string>(),
    getFolderMeta: vi.fn(() => null),
    onOpen: vi.fn(),
    onSelect: vi.fn(),
    ...over
  }
  return { props, ...render(<GridView {...props} />) }
}

/** A desktop-wide viewport: 8 columns, so six photos are one row. */
const stubWidth = (px: number) =>
  stubGlobal("matchMedia", (query: string) => {
    const min = Number(/min-width: (\d+)px/.exec(query)?.[1] ?? 0)
    return { matches: px >= min, addEventListener: () => {}, removeEventListener: () => {} }
  })

describe("GridView", () => {
  it("renders nothing for an empty list", () => {
    const { container } = setup({ photos: [] })
    expect(container.querySelector("[data-index]")).toBeNull()
  })

  it("shows the photos and passes their opening and selecting on", () => {
    const { props } = setup({ selectedKeys: new Set(["p1.jpg"]) })
    fireEvent.click(screen.getByRole("button", { name: "p2.jpg" }))
    expect(props.onOpen).toHaveBeenCalledWith(2)
    expect(screen.getByRole("button", { name: "Deselect p1.jpg" })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Select p3.jpg" }))
    expect(props.onSelect).toHaveBeenCalledWith(3, "toggle")
  })

  it("lays the photos out in as many columns as the width allows", () => {
    for (const [px, cols] of [
      [1400, 8],
      [1100, 6],
      [800, 5],
      [700, 4],
      [400, 3]
    ] as const) {
      stubWidth(px)
      const { container, unmount } = setup({ photos: Array.from({ length: 9 }, (_, i) => makePhoto(`q${i}.jpg`)) })
      const row = container.querySelector<HTMLElement>("[data-index='0']")!
      expect(row.style.gridTemplateColumns).toBe(`repeat(${cols}, minmax(0, 1fr))`)
      expect(row.children).toHaveLength(Math.min(9, cols))
      unmount()
    }
  })

  it("looks up each photo's folder and catalog marks", () => {
    const marks: Marks = { rating: 3, colorLabel: null, flag: "pick" }
    const getFolderMeta = vi.fn((id: string | undefined) => (id ? { name: "Keep", color: "bg-folder-1" } : null))
    setup({ sortedPhotos: { "p0.jpg": "f1" }, getFolderMeta, catalogMarks: new Map([["p0.jpg", marks]]) })
    expect(getFolderMeta).toHaveBeenCalledWith("f1")
    expect(getFolderMeta).toHaveBeenCalledWith(undefined)
  })

  it("centres the grid on the current photo when it opens past the first", () => {
    const scrollTo = vi.fn()
    const proto = HTMLElement.prototype as { scrollTo?: unknown }
    const before = proto.scrollTo
    proto.scrollTo = scrollTo
    try {
      setup({ currentIndex: 4 })
      expect(scrollTo).toHaveBeenCalled()
    } finally {
      proto.scrollTo = before
    }
  })
})
