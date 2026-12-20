import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { ExternalChangeBanner } from "../../../components/EditorView/components"

describe("ExternalChangeBanner", () => {
  it("shows nothing unless asked to", () => {
    const { container } = render(<ExternalChangeBanner show={false} onReload={vi.fn()} onKeep={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it("'Keep mine' keeps this version", async () => {
    const onKeep = vi.fn(async () => {})
    render(<ExternalChangeBanner show onReload={vi.fn()} onKeep={onKeep} />)
    expect(screen.getByRole("status")).toHaveTextContent("Project changed outside NATA")
    await userEvent.click(screen.getByRole("button", { name: "Keep mine" }))
    expect(onKeep).toHaveBeenCalledOnce()
  })

  it("'Reload' disables 'Keep mine' while it runs and enables it again afterwards", async () => {
    let finish = () => {}
    const onReload = vi.fn(() => new Promise<void>(resolve => (finish = resolve)))
    render(<ExternalChangeBanner show onReload={onReload} onKeep={vi.fn()} />)
    await userEvent.click(screen.getByRole("button", { name: "Reload" }))
    expect(onReload).toHaveBeenCalledOnce()
    expect(screen.getByRole("button", { name: "Keep mine" })).toBeDisabled()
    await act(async () => finish()) // the state update after the promise settles belongs inside act
    expect(screen.getByRole("button", { name: "Keep mine" })).toBeEnabled()
  })
})
