import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi, type Mock } from "bun:test"

import { useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { WelcomeView } from "../../../components/WelcomeView"

const setup = (overrides: Partial<React.ComponentProps<typeof WelcomeView>> = {}) => {
  const props = {
    isLoading: false,
    onLoadDirectory: vi.fn(),
    onOpenRecent: vi.fn(),
    onDropFolder: vi.fn(),
    ...overrides
  }
  render(<WelcomeView {...props} />)
  return { ...props, onDropFolder: props.onDropFolder as Mock<(handle: unknown) => unknown> }
}

describe("WelcomeView (Launcher)", () => {
  it("has one main action, Open folder, with the drag hint as its description", () => {
    setup()
    const target = screen.getByRole("button", { name: "Open folder" })
    expect(target).toHaveAccessibleDescription("Or drag a project folder here.")
    expect(screen.getByRole("heading", { name: "Open a folder to start" })).toBeInTheDocument()
  })

  it("opens the picker when the target is pressed", () => {
    const { onLoadDirectory } = setup()
    fireEvent.click(screen.getByRole("button", { name: "Open folder" }))
    expect(onLoadDirectory).toHaveBeenCalledTimes(1)
  })

  it("pressing the frame around the button runs the same action once", () => {
    const { onLoadDirectory } = setup()
    fireEvent.click(screen.getByRole("button", { name: "Open folder" }).closest("[data-over]")!)
    expect(onLoadDirectory).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: "Open folder" }))
    expect(onLoadDirectory).toHaveBeenCalledTimes(2) // the button does not also trigger the frame
  })

  it("hands a dropped folder's handle promise to the opener and shows the drag state meanwhile", async () => {
    const { onDropFolder } = setup()
    const target = screen.getByRole("button", { name: "Open folder" }).closest("[data-over]") as HTMLElement
    const handle = { kind: "directory", name: "Liburan" }
    const getAsFileSystemHandle = vi.fn(async () => handle)

    fireEvent.dragEnter(target)
    expect(target).toHaveAttribute("data-over", "true")
    fireEvent.drop(target, { dataTransfer: { items: [{ kind: "file", getAsFileSystemHandle }] } })

    expect(target).toHaveAttribute("data-over", "false")
    expect(getAsFileSystemHandle).toHaveBeenCalledTimes(1) // inside the drop event, where the item is valid
    expect(await onDropFolder.mock.calls[0][0]).toBe(handle)
  })

  it("ignores a drop while a folder is already being read", () => {
    const { onDropFolder } = setup({ isLoading: true })
    fireEvent.drop(screen.getByRole("button", { name: "Reading folder…" }).closest("[data-over]")!, {
      dataTransfer: { items: [{ kind: "file", getAsFileSystemHandle: async () => null }] }
    })
    expect(onDropFolder).not.toHaveBeenCalled()
  })

  it("the footer's About link opens Settings on the About tab", () => {
    setup()
    fireEvent.click(screen.getByRole("button", { name: "About" }))
    expect(useSettingsDialog.getState()).toMatchObject({ open: true, tab: "about" })
  })
})
