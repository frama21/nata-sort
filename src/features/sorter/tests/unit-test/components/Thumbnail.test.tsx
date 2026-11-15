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

const setup = () => {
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
})
