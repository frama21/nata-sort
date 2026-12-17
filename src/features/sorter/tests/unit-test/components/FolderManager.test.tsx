import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "bun:test"

import { useStatusStore } from "@/shared/stores/status.store"
import { FolderManager } from "../../../components/FolderManager"
import type { SortFolder } from "@/core/project"

afterEach(() => useStatusStore.setState({ statuses: [] }))

const folder = (id: string, name: string, shortcut: string): SortFolder => ({
  id,
  name,
  shortcut,
  color: "bg-red-500",
  createdAt: 0,
  dirHandle: null
})

const setup = (folders: SortFolder[] = []) => {
  const props = {
    folders,
    moveMode: "copy" as const,
    onAdd: vi.fn(async () => true),
    onRemove: vi.fn(async () => {}),
    onSetShortcut: vi.fn(async () => {}),
    onSetColor: vi.fn(async () => {}),
    counts: { f1: 4 } as Record<string, number>,
    onAssign: vi.fn(async () => {}),
    onMoveModeChange: vi.fn(),
    currentIndex: 3,
    canUndo: false,
    onUndo: vi.fn(),
    onJumpUnsorted: vi.fn()
  }
  render(<FolderManager {...props} />)
  return { props, user: userEvent.setup() }
}

describe("FolderManager", () => {
  it("adds a folder with Enter and clears the input", async () => {
    const { props, user } = setup()
    const input = screen.getByLabelText("Add folder", { selector: "input" })

    await user.type(input, "  Keep  {Enter}")

    expect(props.onAdd).toHaveBeenCalledWith("Keep")
    expect(input).toHaveValue("")
  })

  it("an Enter that confirms an IME candidate does not add the folder", async () => {
    const { props, user } = setup()
    const input = screen.getByLabelText("Add folder", { selector: "input" })
    await user.type(input, "写真")

    fireEvent.keyDown(input, { key: "Enter", isComposing: true })
    fireEvent.keyDown(input, { key: "Enter", keyCode: 229 })
    expect(props.onAdd).not.toHaveBeenCalled()

    fireEvent.keyDown(input, { key: "Enter" })
    expect(props.onAdd).toHaveBeenCalledWith("写真")
  })

  it("disables the add button until a name is typed", async () => {
    const { user } = setup()
    const add = screen.getByRole("button", { name: "Add folder" })
    expect(add).toBeDisabled()
    await user.type(screen.getByLabelText("Add folder", { selector: "input" }), "x")
    expect(add).toBeEnabled()
  })

  it("a click on the row sorts the current photo; the row shows its count and key", async () => {
    const { props, user } = setup([folder("f1", "Keep", "1")])
    const row = screen.getByRole("button", { name: "Sort to Keep" })
    expect(row).toHaveTextContent("Keep")
    expect(row).toHaveTextContent("4")
    expect(screen.getByRole("button", { name: "Change shortcut for folder Keep" })).toHaveTextContent("1")

    await user.click(row)
    expect(props.onAssign).toHaveBeenCalledWith(3, "f1")
  })

  it("shows the badge hint while a folder has no key", () => {
    setup([folder("f1", "Keep", ""), folder("f2", "Trash", "2")])
    expect(screen.getByText("Click the badge to set a shortcut", { selector: "p" })).toBeInTheDocument()
  })

  it("clicking the shortcut badge records the next key", async () => {
    const { props, user } = setup([folder("f1", "Keep", "1")])
    await user.click(screen.getByRole("button", { name: "Change shortcut for folder Keep" }))
    await user.keyboard("k")
    expect(props.onSetShortcut).toHaveBeenCalledWith("f1", "k")
    expect(props.onAssign).not.toHaveBeenCalled()
  })

  describe("recording a shortcut", () => {
    const record = async () => {
      const ctx = setup([folder("f1", "Keep", "1")])
      await ctx.user.click(screen.getByRole("button", { name: "Change shortcut for folder Keep" }))
      return ctx
    }

    it("Escape cancels without setting anything", async () => {
      const { props, user } = await record()
      await user.keyboard("{Escape}")
      await user.keyboard("k")
      expect(props.onSetShortcut).not.toHaveBeenCalled()
    })

    it("a lone modifier press keeps listening for the real key", async () => {
      const { props, user } = await record()
      await user.keyboard("{Shift>}{/Shift}")
      expect(props.onSetShortcut).not.toHaveBeenCalled()
      await user.keyboard("k")
      expect(props.onSetShortcut).toHaveBeenCalledWith("f1", "k")
    })

    it("refuses Ctrl, Alt or ⌘ combinations with an error and stops recording", async () => {
      const { props, user } = await record()
      await user.keyboard("{Control>}p{/Control}")
      expect(props.onSetShortcut).not.toHaveBeenCalled()
      expect(useStatusStore.getState().statuses.map(s => s.message)).toEqual([
        "A shortcut can’t be a modifier combination (Ctrl/Alt/⌘)"
      ])
      await user.keyboard("k")
      expect(props.onSetShortcut).not.toHaveBeenCalled()
    })

    it("refuses Shift + a digit, which rates or labels a photo", async () => {
      const { props } = await record()
      fireEvent.keyDown(window, { key: "!", code: "Digit1", shiftKey: true })
      expect(props.onSetShortcut).not.toHaveBeenCalled()
      expect(useStatusStore.getState().statuses).toHaveLength(1)
      expect(useStatusStore.getState().statuses[0].type).toBe("error")
    })

    it("accepts Shift with another key", async () => {
      const { props } = await record()
      fireEvent.keyDown(window, { key: "K", shiftKey: true })
      expect(props.onSetShortcut).toHaveBeenCalledWith("f1", "K")
    })
  })

  it("the row menu changes the colour and deletes after a confirmation", async () => {
    const { props, user } = setup([folder("f1", "Keep", "1")])

    await user.click(screen.getByRole("button", { name: "Actions for Keep" }))
    await user.click(await screen.findByRole("menuitem", { name: "Change color" }))
    await user.click(await screen.findByRole("radio", { name: "Color 3" }))
    expect(props.onSetColor).toHaveBeenCalledWith("f1", "bg-folder-3")

    // Deleting asks first: cancelling keeps the folder, confirming removes it.
    await user.click(screen.getByRole("button", { name: "Actions for Keep" }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }))
    await user.click(screen.getByRole("button", { name: "Keep folder" }))
    expect(props.onRemove).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Actions for Keep" }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }))
    await user.click(screen.getByRole("button", { name: /^Delete folder$/ }))
    expect(props.onRemove).toHaveBeenCalledWith("f1")
  })

  it("paints a custom folder colour on the row's square", () => {
    setup([{ ...folder("f1", "Keep", "1"), color: "#14b8a6" }])
    const dot = screen.getByRole("button", { name: "Sort to Keep" }).querySelector("span[aria-hidden]")!
    expect(dot).toHaveStyle({ backgroundColor: "#14b8a6" })
  })

  it("keeps a rejected name in the field and explains why", async () => {
    const { props, user } = setup([folder("f1", "Keep", "1")])
    const input = screen.getByLabelText("Add folder", { selector: "input" })

    await user.type(input, "a/b{Enter}")
    expect(input).toHaveValue("a/b")
    expect(input).toHaveAccessibleDescription(/can.t contain/)
    expect(props.onAdd).not.toHaveBeenCalled()

    await user.clear(input)
    await user.type(input, "keep{Enter}") // same as "Keep", ignoring case
    expect(input).toHaveAccessibleDescription(/already exists/)
    expect(props.onAdd).not.toHaveBeenCalled()
  })

  it("keeps the name when the folder could not be created", async () => {
    const { props, user } = setup()
    props.onAdd.mockResolvedValueOnce(false)
    const input = screen.getByLabelText("Add folder", { selector: "input" })

    await user.type(input, "Keep{Enter}")
    expect(input).toHaveValue("Keep")
  })

  it("keeps undo disabled when there is nothing to undo", () => {
    setup()
    expect(screen.getByRole("button", { name: /Undo/ })).toBeDisabled()
  })
})
