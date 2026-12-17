import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "bun:test"

import { stubGetter, stubGlobal } from "@/test/globals"
import { makePhoto } from "@/test/sorter-views-fakes"

import { Filmstrip } from "../../../components/Filmstrip"

stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} }))

// happy-dom lays nothing out: give every element a size, or the virtualizer sees an empty viewport.
beforeEach(() => {
  stubGetter(HTMLElement.prototype, "clientWidth", () => 800)
  stubGetter(HTMLElement.prototype, "clientHeight", () => 600)
})

const photos = Array.from({ length: 5 }, (_, i) => makePhoto(`p${i}.jpg`))

const setup = (over: Partial<Parameters<typeof Filmstrip>[0]> = {}) => {
  const props = {
    photos,
    currentIndex: 1,
    selectedKeys: new Set<string>(["p2.jpg"]),
    sortedPhotos: { "p0.jpg": "f1" },
    rawPreviewUrls: new Map<string, string>(),
    getFolderMeta: vi.fn(() => null),
    onOpen: vi.fn(),
    onSelect: vi.fn(),
    ...over
  }
  return { props, ...render(<Filmstrip {...props} />) }
}

describe("Filmstrip", () => {
  it("renders nothing without photos", () => {
    setup({ photos: [] })
    expect(screen.queryByRole("listbox")).toBeNull()
  })

  it("lists the photos in a horizontal listbox; a click opens one and the check selects it", () => {
    const { props } = setup()
    const list = screen.getByRole("listbox", { name: "Photo filmstrip" })
    expect(list).toHaveAttribute("aria-orientation", "horizontal")
    fireEvent.click(screen.getByRole("option", { name: "p3.jpg" }))
    expect(props.onOpen).toHaveBeenCalledWith(3)
    fireEvent.click(screen.getByRole("button", { name: "Select p0.jpg" }))
    expect(props.onSelect).toHaveBeenCalledWith(0, "toggle")
    expect(screen.getByRole("button", { name: "Deselect p2.jpg" })).toBeInTheDocument()
  })

  it("sizes its items for the width and follows the current photo", () => {
    stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }))
    const { rerender, props } = setup({ currentIndex: 0 })
    rerender(<Filmstrip {...props} currentIndex={4} className="extra" />)
    expect(screen.getByRole("option", { name: "p4.jpg" })).toBeInTheDocument()
  })
})
