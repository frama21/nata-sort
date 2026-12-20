import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it } from "bun:test"

import { stubGlobal } from "@/test/globals"
import { useShortcutHints } from "@/shared/stores/shortcut-hints.store"
import { ShortcutHelp } from "../../../components/ShortcutHelp"

/** A desktop with a keyboard: a fine pointer and a window wide enough for the three-column layout. */
const stubScreen = ({ touch = false, wide = true } = {}) =>
  stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("pointer: coarse") ? touch : query.includes("min-width: 1080px") ? wide : false,
    addEventListener: () => {},
    removeEventListener: () => {}
  }))

describe("ShortcutHelp", () => {
  beforeEach(() => {
    act(() => useShortcutHints.getState().setShow(true))
  })

  it("lists the main shortcuts under the canvas and hides them for good on request", async () => {
    stubScreen()
    render(<ShortcutHelp />)
    expect(screen.getByText("Sort into a folder")).toBeInTheDocument()
    expect(screen.getByText("Previous or next")).toBeInTheDocument()
    expect(screen.getByText("Undo")).toBeInTheDocument()
    // Rating, "Next unsorted" and "All shortcuts" are left out of the legend (the guide still lists them).
    for (const left of ["Rate", "Next unsorted", "All shortcuts"]) expect(screen.queryByText(left)).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Hide shortcut hints" }))
    expect(screen.queryByText("Sort into a folder")).toBeNull()
    expect(useShortcutHints.getState().show).toBe(false)
  })

  it("shows nothing once the user hid it", () => {
    stubScreen()
    act(() => useShortcutHints.getState().setShow(false))
    const { container } = render(<ShortcutHelp />)
    expect(container).toBeEmptyDOMElement()
  })

  it("shows nothing on a touch screen or in a window narrower than 1080 px", () => {
    stubScreen({ touch: true })
    const touch = render(<ShortcutHelp />)
    expect(touch.container).toBeEmptyDOMElement()
    touch.unmount()
    stubScreen({ wide: false })
    expect(render(<ShortcutHelp />).container).toBeEmptyDOMElement()
  })
})
