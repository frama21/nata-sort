import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "bun:test"
import { stubGlobal } from "@/test/globals"

import { Thumbnail } from "../../../components/Thumbnail"
import type { PhotoFile } from "../../../types/sorter.types"

const photo = {
  key: "a.jpg",
  name: "a.jpg",
  file: new File([], "a.jpg"),
  format: { category: "image", label: "JPG", previewable: true }
} as unknown as PhotoFile

const setup = (isSelected = false) => {
  const onSelect = vi.fn()
  const onOpen = vi.fn()
  render(
    <Thumbnail
      photo={photo}
      index={3}
      isCurrent={false}
      isSelected={isSelected}
      folderMeta={null}
      onOpen={onOpen}
      onSelect={onSelect}
    />
  )
  return { onSelect, onOpen, thumb: screen.getByRole("button", { name: "a.jpg" }) }
}

stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:a", revokeObjectURL: () => {} }))

describe("Thumbnail (click opens, a check button selects)", () => {
  it("a click opens the photo; Ctrl or ⌘ toggles and Shift selects a range", () => {
    const { onSelect, onOpen, thumb } = setup()
    fireEvent.click(thumb)
    expect(onOpen).toHaveBeenCalledWith(3)
    fireEvent.click(thumb, { ctrlKey: true })
    fireEvent.click(thumb, { metaKey: true })
    fireEvent.click(thumb, { shiftKey: true })
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls).toEqual([
      [3, "toggle"],
      [3, "toggle"],
      [3, "range"]
    ])
  })

  it("the check button toggles the selection and reports its state", () => {
    const { onSelect, onOpen } = setup()
    const check = screen.getByRole("button", { name: "Select a.jpg" })
    expect(check).toHaveAttribute("aria-pressed", "false")
    fireEvent.click(check)
    fireEvent.click(check, { shiftKey: true })
    expect(onSelect.mock.calls).toEqual([
      [3, "toggle"],
      [3, "range"]
    ])
    expect(onOpen).not.toHaveBeenCalled()
  })

  it("a selected photo offers to deselect", () => {
    setup(true)
    expect(screen.getByRole("button", { name: "Deselect a.jpg" })).toHaveAttribute("aria-pressed", "true")
  })

  it("on touch a tap opens and a long press selects without also opening", () => {
    vi.useFakeTimers()
    try {
      const { onSelect, onOpen, thumb } = setup()
      fireEvent.pointerDown(thumb, { pointerType: "touch" })
      fireEvent.pointerUp(thumb, { pointerType: "touch" })
      fireEvent.click(thumb)
      expect(onOpen).toHaveBeenCalledTimes(1)
      expect(onSelect).not.toHaveBeenCalled()

      fireEvent.pointerDown(thumb, { pointerType: "touch" })
      vi.advanceTimersByTime(500)
      fireEvent.pointerUp(thumb, { pointerType: "touch" })
      fireEvent.click(thumb)
      expect(onSelect).toHaveBeenCalledWith(3, "toggle")
      expect(onOpen).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })
})
