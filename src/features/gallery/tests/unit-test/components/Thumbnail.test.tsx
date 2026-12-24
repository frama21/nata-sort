import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "bun:test"
import { stubGlobal } from "@/test/globals"

import { Thumbnail } from "../../../components"
import type { PhotoFile } from "@/core/project"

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

  it("shows the folder chip and the catalog marks over the picture", () => {
    render(
      <Thumbnail
        photo={photo}
        index={0}
        isCurrent
        isSelected={false}
        folderMeta={{ name: "Keep", color: "bg-folder-2" }}
        marks={{ rating: 4, colorLabel: "red", flag: "pick" }}
        onOpen={() => {}}
        onSelect={() => {}}
      />
    )
    expect(screen.getByTitle("Keep")).toHaveClass("bg-folder-2")
    expect(screen.getAllByRole("img", { name: "Rating 4 of 5" }).length).toBeGreaterThan(0)
    expect(screen.getByRole("button", { name: "a.jpg" })).toHaveAttribute("aria-current", "true")
  })

  it("paints a custom folder colour inline, with readable text", () => {
    render(
      <Thumbnail
        photo={photo}
        index={0}
        isCurrent
        isSelected={false}
        folderMeta={{ name: "Mine", color: "#102030" }}
        marks={{ rating: 0, colorLabel: "#14b8a6", flag: null }}
        onOpen={() => {}}
        onSelect={() => {}}
      />
    )
    expect(screen.getByTitle("Mine")).toHaveStyle({ backgroundColor: "#102030", color: "#ffffff" })
    expect(screen.getAllByRole("img", { name: "Label #14b8a6" }).length).toBeGreaterThan(0)
  })

  it("puts the catalog marks at the top right, level with the check button, and the folder chip bottom left", () => {
    render(
      <Thumbnail
        photo={photo}
        index={0}
        isCurrent={false}
        isSelected={false}
        folderMeta={{ name: "Keep", color: "bg-folder-1" }}
        marks={{ rating: 3, colorLabel: "red", flag: "pick" }}
        onOpen={() => {}}
        onSelect={() => {}}
      />
    )
    const marks = screen.getAllByRole("img", { name: "Rating 3 of 5" })[0].closest("span.absolute")!
    expect(marks.className).toContain("top-1")
    expect(marks.className).toContain("right-1")
    expect(marks.className).toContain("h-6")
    const row = screen.getByTitle("Keep").parentElement!
    expect(row.className).toContain("bottom-1.5")
    expect(row.className).toContain("inset-x-1.5")
  })

  it("shows the decoder's picture for a video, still marked as a video with its duration", () => {
    const clip = {
      ...photo,
      format: { category: "video", label: "MP4", previewable: true },
      metadata: { duration: 42 }
    } as unknown as PhotoFile
    const { rerender } = render(
      <Thumbnail
        photo={clip}
        index={0}
        isCurrent={false}
        isSelected={false}
        folderMeta={null}
        onOpen={() => {}}
        onSelect={() => {}}
      />
    )
    expect(document.querySelector("img")).toBeNull()
    rerender(
      <Thumbnail
        photo={clip}
        index={0}
        isCurrent={false}
        isSelected={false}
        folderMeta={null}
        rawPreviewUrl="blob:frame"
        onOpen={() => {}}
        onSelect={() => {}}
      />
    )
    expect(document.querySelector("img")).toHaveAttribute("src", "blob:frame")
    expect(screen.getByText("0:42")).toBeInTheDocument()
  })

  it("shows the decoder's picture for a HEIC", () => {
    const heic = {
      ...photo,
      format: { category: "other", label: "HEIC", previewable: false, decoder: "heic" }
    } as unknown as PhotoFile
    render(
      <Thumbnail
        photo={heic}
        index={0}
        isCurrent={false}
        isSelected={false}
        folderMeta={null}
        rawPreviewUrl="blob:heic"
        onOpen={() => {}}
        onSelect={() => {}}
      />
    )
    expect(document.querySelector("img")).toHaveAttribute("src", "blob:heic")
  })

  it("shows no chips for a photo without data", () => {
    setup()
    expect(document.querySelector("[title]:not(button)")).toBeNull()
    expect(screen.queryByRole("img", { name: /Rating/ })).toBeNull()
  })

  it("marks the loading image with a skeleton that does not shimmer", () => {
    setup()
    const skeleton = document.querySelector("span.skeleton")!
    expect(skeleton.className).toContain("after:hidden")
    fireEvent.load(document.querySelector("img")!)
    expect(document.querySelector("span.skeleton")).toBeNull()
  })

  it("falls back to the format placeholder when the picture cannot be decoded", () => {
    setup()
    expect(screen.queryByText("JPG")).toBeNull()
    fireEvent.error(document.querySelector("img")!)
    expect(screen.getByText("JPG")).toBeInTheDocument()
  })

  it("a filmstrip item is an option of a listbox, and a long press is cancelled by leaving", () => {
    vi.useFakeTimers()
    try {
      const onSelect = vi.fn()
      render(
        <Thumbnail
          photo={photo}
          index={1}
          isCurrent
          isSelected={false}
          folderMeta={null}
          size="sm"
          onOpen={() => {}}
          onSelect={onSelect}
        />
      )
      const option = screen.getByRole("option", { name: "a.jpg" })
      expect(option).toHaveAttribute("aria-selected", "true")
      expect(screen.queryByText("a.jpg", { selector: "span" })).toBeNull()
      fireEvent.pointerDown(option, { pointerType: "touch" })
      fireEvent.pointerLeave(option, { pointerType: "touch" })
      vi.advanceTimersByTime(600)
      expect(onSelect).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })
})
