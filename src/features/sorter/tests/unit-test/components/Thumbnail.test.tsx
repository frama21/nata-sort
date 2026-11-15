import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { Thumbnail } from "../../../components/Thumbnail"
import type { PhotoFile } from "../../../types/sorter.types"

const photo = {
  key: "a.jpg",
  name: "a.jpg",
  url: "blob:a",
  format: { category: "image", label: "JPG" }
} as unknown as PhotoFile

const setup = (selectionMode = false) => {
  const onSelect = vi.fn()
  const onOpen = vi.fn()
  render(
    <Thumbnail
      photo={photo}
      index={3}
      isCurrent={false}
      isSelected={false}
      folderMeta={null}
      onOpen={onOpen}
      onSelect={onSelect}
      selectionMode={selectionMode}
    />
  )
  return { onSelect, onOpen, thumb: screen.getByRole("button", { name: "a.jpg" }) }
}

describe("Thumbnail in the grid (MediaThumbnail model)", () => {
  it("a click selects only this photo, Ctrl or ⌘ toggles it, Shift selects a range", () => {
    const { onSelect, thumb } = setup()
    fireEvent.click(thumb)
    fireEvent.click(thumb, { ctrlKey: true })
    fireEvent.click(thumb, { metaKey: true })
    fireEvent.click(thumb, { shiftKey: true })
    expect(onSelect.mock.calls).toEqual([
      [3, "only"],
      [3, "toggle"],
      [3, "toggle"],
      [3, "range"]
    ])
  })

  it("a double click or Enter opens it, and there is no checkbox button", () => {
    const { onOpen, thumb } = setup()
    fireEvent.doubleClick(thumb)
    fireEvent.keyDown(thumb, { key: "Enter" })
    expect(onOpen).toHaveBeenCalledTimes(2)
    expect(onOpen).toHaveBeenCalledWith(3)
    expect(screen.getAllByRole("button")).toHaveLength(1)
  })

  it("on a touch screen a tap opens, a long press selects, and a tap then toggles", () => {
    vi.useFakeTimers()
    try {
      const first = setup()
      fireEvent.pointerDown(first.thumb, { pointerType: "touch" })
      fireEvent.pointerUp(first.thumb, { pointerType: "touch" })
      fireEvent.click(first.thumb)
      expect(first.onOpen).toHaveBeenCalledWith(3)
      expect(first.onSelect).not.toHaveBeenCalled()

      fireEvent.pointerDown(first.thumb, { pointerType: "touch" })
      vi.advanceTimersByTime(500)
      fireEvent.pointerUp(first.thumb, { pointerType: "touch" })
      fireEvent.click(first.thumb) // the click that ends the long press does not also open
      expect(first.onSelect).toHaveBeenCalledWith(3, "toggle")
      expect(first.onOpen).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it("while selecting on touch, a tap toggles instead of opening", () => {
    const { onSelect, onOpen, thumb } = setup(true)
    fireEvent.pointerDown(thumb, { pointerType: "touch" })
    fireEvent.pointerUp(thumb, { pointerType: "touch" })
    fireEvent.click(thumb)
    expect(onSelect).toHaveBeenCalledWith(3, "toggle")
    expect(onOpen).not.toHaveBeenCalled()
  })
})
