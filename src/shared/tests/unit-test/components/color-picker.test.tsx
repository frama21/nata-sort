import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"
import { useState } from "react"

import { ColorPicker, CustomColorPane } from "@/shared/components/ui/color-picker"
import type { HexColor } from "@/core/project"

// happy-dom has no pointer capture and no layout: a set stands in for the capture, the area and rail are 200 x 100.
const captured = new Set<number>()
const proto = HTMLElement.prototype as unknown as Record<string, unknown>
const saved = {
  set: proto.setPointerCapture,
  has: proto.hasPointerCapture,
  release: proto.releasePointerCapture,
  rect: proto.getBoundingClientRect
}

beforeEach(() => {
  captured.clear()
  proto.setPointerCapture = (id: number) => captured.add(id)
  proto.hasPointerCapture = (id: number) => captured.has(id)
  proto.releasePointerCapture = function (this: HTMLElement, id: number) {
    captured.delete(id)
    this.dispatchEvent(new Event("lostpointercapture", { bubbles: true }))
  }
  proto.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect
})
afterEach(() => {
  proto.setPointerCapture = saved.set
  proto.hasPointerCapture = saved.has
  proto.releasePointerCapture = saved.release
  proto.getBoundingClientRect = saved.rect
  delete (window as unknown as Record<string, unknown>).EyeDropper
})

const setup = (value: HexColor = "#ff0000", extra: { cancel?: boolean } = {}) => {
  const onChange = vi.fn()
  const onCommit = vi.fn()
  const onCancel = vi.fn()
  const view = render(
    <ColorPicker
      label="Custom color"
      value={value}
      onChange={onChange}
      onCommit={onCommit}
      onCancel={extra.cancel === false ? undefined : onCancel}
    />
  )
  return {
    onChange,
    onCommit,
    onCancel,
    view,
    area: screen.getByRole("slider", { name: "Saturation and brightness" }),
    hue: screen.getByRole("slider", { name: "Hue" }),
    hex: screen.getByRole("textbox", { name: "Hex" }) as HTMLInputElement
  }
}

const press = (el: Element, key: string, init: object = {}) => fireEvent.keyDown(el, { key, ...init })

describe("ColorPicker", () => {
  it("is a named group of two sliders, the chip and the hex field", () => {
    const { area, hue, hex } = setup()
    expect(screen.getByRole("group", { name: "Custom color" })).toBeInTheDocument()
    expect(area).toHaveAttribute("aria-roledescription", "2D slider")
    expect(area).toHaveAttribute("aria-valuenow", "100")
    expect(area).toHaveAttribute("aria-valuetext", "Saturation 100%, brightness 100%")
    expect(hue).toHaveAttribute("aria-valuetext", "0°")
    expect(hue).toHaveAttribute("aria-valuemax", "360")
    expect(hex.value).toBe("#ff0000")
    expect(
      screen.getByRole("group", { name: "Starting color #ff0000, current color #ff0000" })
    ).toBeInTheDocument()
  })

  it("falls back to black for a value that is not a canonical hex", () => {
    const { hex } = setup("#FF0000" as HexColor)
    expect(hex.value).toBe("#000000")
  })

  it("previews while dragging the area and commits once on release", () => {
    const { area, onChange, onCommit, hex } = setup()
    fireEvent.pointerDown(area, { button: 0, pointerId: 1, clientX: 100, clientY: 0 })
    expect(onChange).toHaveBeenLastCalledWith("#ff8080")
    fireEvent.pointerMove(area, { pointerId: 1, clientX: 200, clientY: 100 })
    expect(onChange).toHaveBeenLastCalledWith("#000000")
    fireEvent.pointerMove(area, { pointerId: 1, clientX: 400, clientY: -50 }) // clamped into the box
    expect(onChange).toHaveBeenLastCalledWith("#ff0000")
    expect(onCommit).not.toHaveBeenCalled()
    fireEvent.pointerUp(area, { pointerId: 1, clientX: 100, clientY: 50 })
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenCalledWith("#804040")
    expect(hex.value).toBe("#804040")
  })

  it("ignores other buttons, and moves or releases without a capture", () => {
    const { area, onChange, onCommit } = setup()
    fireEvent.pointerDown(area, { button: 2, pointerId: 1, clientX: 100, clientY: 0 })
    fireEvent.pointerMove(area, { pointerId: 1, clientX: 100, clientY: 0 })
    fireEvent.pointerUp(area, { pointerId: 1, clientX: 100, clientY: 0 })
    expect(onChange).not.toHaveBeenCalled()
    expect(onCommit).not.toHaveBeenCalled()
  })

  it("drags the hue rail", () => {
    const { hue, onChange, onCommit } = setup()
    fireEvent.pointerDown(hue, { button: 0, pointerId: 2, clientX: 100, clientY: 5 }) // half way: 180 degrees
    expect(onChange).toHaveBeenLastCalledWith("#00ffff")
    expect(hue).toHaveAttribute("aria-valuenow", "180")
    fireEvent.pointerUp(hue, { pointerId: 2, clientX: 100, clientY: 5 })
    expect(onCommit).toHaveBeenCalledWith("#00ffff")
  })

  it("moves the area with the arrow keys, 1 % or 10 % with Shift, and the other keys", () => {
    const { area, onChange } = setup()
    press(area, "ArrowLeft")
    expect(area).toHaveAttribute("aria-valuetext", "Saturation 99%, brightness 100%")
    press(area, "ArrowRight", { shiftKey: true }) // clamped at 1
    expect(area).toHaveAttribute("aria-valuenow", "100")
    press(area, "ArrowDown", { shiftKey: true })
    expect(area).toHaveAttribute("aria-valuetext", "Saturation 100%, brightness 90%")
    press(area, "ArrowUp")
    expect(area).toHaveAttribute("aria-valuetext", "Saturation 100%, brightness 91%")
    press(area, "PageDown")
    expect(area).toHaveAttribute("aria-valuetext", "Saturation 100%, brightness 81%")
    press(area, "PageUp")
    expect(area).toHaveAttribute("aria-valuetext", "Saturation 100%, brightness 91%")
    press(area, "Home")
    expect(area).toHaveAttribute("aria-valuenow", "0")
    press(area, "End")
    expect(area).toHaveAttribute("aria-valuenow", "100")
    expect(onChange).toHaveBeenCalled()
    const calls = onChange.mock.calls.length
    expect(fireEvent.keyDown(area, { key: "a" })).toBe(true) // not handled: not prevented
    expect(onChange).toHaveBeenCalledTimes(calls)
  })

  it("commits the area on Enter, and on blur after a key change only", () => {
    const { area, onCommit } = setup()
    fireEvent.blur(area)
    expect(onCommit).not.toHaveBeenCalled()
    press(area, "ArrowLeft")
    fireEvent.blur(area)
    expect(onCommit).toHaveBeenCalledTimes(1)
    fireEvent.blur(area)
    expect(onCommit).toHaveBeenCalledTimes(1)
    press(area, "Enter")
    expect(onCommit).toHaveBeenCalledTimes(2)
  })

  it("moves the hue with the keys and commits on Enter and on blur", () => {
    const { hue, onCommit } = setup()
    press(hue, "ArrowRight")
    expect(hue).toHaveAttribute("aria-valuenow", "1")
    press(hue, "ArrowUp", { shiftKey: true })
    expect(hue).toHaveAttribute("aria-valuenow", "11")
    press(hue, "ArrowLeft")
    expect(hue).toHaveAttribute("aria-valuenow", "10")
    press(hue, "ArrowDown")
    expect(hue).toHaveAttribute("aria-valuenow", "9")
    press(hue, "PageUp")
    expect(hue).toHaveAttribute("aria-valuenow", "19")
    press(hue, "PageDown")
    expect(hue).toHaveAttribute("aria-valuenow", "9")
    press(hue, "End")
    expect(hue).toHaveAttribute("aria-valuenow", "360")
    press(hue, "Home")
    expect(hue).toHaveAttribute("aria-valuenow", "0")
    expect(fireEvent.keyDown(hue, { key: "a" })).toBe(true)
    fireEvent.blur(hue)
    expect(onCommit).toHaveBeenCalledTimes(1)
    press(hue, "Enter")
    expect(onCommit).toHaveBeenCalledTimes(2)
  })

  it("keeps the hue of a grey, so the slider does not jump to 0", () => {
    const { hue, hex } = setup("#0000ff")
    expect(hue).toHaveAttribute("aria-valuenow", "240")
    fireEvent.change(hex, { target: { value: "#808080" } })
    expect(hue).toHaveAttribute("aria-valuenow", "240")
    fireEvent.change(hex, { target: { value: "#000" } })
    expect(hue).toHaveAttribute("aria-valuenow", "240")
  })

  it("types a hex: a valid one is the preview at once, a half-typed one is not an error", async () => {
    const user = userEvent.setup()
    const { hex, onChange, area } = setup()
    await user.clear(hex)
    await user.type(hex, "#ab")
    expect(screen.queryByText("Invalid hex")).toBeNull()
    expect(hex).not.toHaveAttribute("aria-invalid")
    await user.type(hex, "cdef")
    expect(onChange).toHaveBeenLastCalledWith("#abcdef")
    expect(area).toHaveAttribute("aria-valuenow", "28")
  })

  it("flags a hex that cannot be one, keeps the last good colour, and clears on blur", async () => {
    const user = userEvent.setup()
    const { hex, area, onChange } = setup("#00ff00")
    await user.clear(hex)
    await user.type(hex, "#zz")
    expect(hex).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText("Invalid hex")).toBeInTheDocument()
    expect(hex.getAttribute("aria-describedby")).toBe(screen.getByText("Invalid hex").id)
    expect(onChange).not.toHaveBeenCalled()
    expect(area).toHaveAttribute("aria-valuenow", "100")
    fireEvent.blur(hex)
    expect(hex.value).toBe("#00ff00")
    expect(screen.queryByText("Invalid hex")).toBeNull()
  })

  it("flags seven digits, and Enter on an unfinished hex; Enter on a valid one commits it", async () => {
    const user = userEvent.setup()
    const { hex, onCommit } = setup()
    await user.clear(hex)
    await user.type(hex, "#1234567")
    expect(hex).toHaveAttribute("aria-invalid", "true")
    await user.clear(hex)
    await user.type(hex, "#12")
    expect(hex).not.toHaveAttribute("aria-invalid")
    await user.keyboard("{Enter}")
    expect(hex).toHaveAttribute("aria-invalid", "true")
    expect(onCommit).not.toHaveBeenCalled()
    await user.clear(hex)
    await user.type(hex, "ABC{Enter}")
    expect(onCommit).toHaveBeenCalledWith("#aabbcc")
    expect(hex.value).toBe("#aabbcc")
    await user.keyboard("a") // other keys do nothing special
  })

  it("Enter on an untouched field commits the colour as it is", async () => {
    const user = userEvent.setup()
    const { hex, onCommit } = setup("#123456")
    hex.focus()
    await user.keyboard("{Enter}")
    expect(onCommit).toHaveBeenCalledWith("#123456")
  })

  it("the chip's start half goes back to the starting colour, and is inert at the start", () => {
    const { area, onCommit, hex } = setup("#ff0000")
    const reset = screen.getByRole("button", { name: "Reset to starting color #ff0000" })
    expect(reset).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(reset)
    expect(onCommit).not.toHaveBeenCalled()
    press(area, "ArrowLeft")
    expect(reset).toHaveAttribute("aria-disabled", "false")
    fireEvent.click(reset)
    expect(onCommit).toHaveBeenCalledWith("#ff0000")
    expect(hex.value).toBe("#ff0000")
  })

  it("follows a new `value` from the owner", () => {
    const Owner = () => {
      const [v, setV] = useState<HexColor>("#ff0000")
      return (
        <>
          <button onClick={() => setV("#0000ff")}>blue</button>
          <ColorPicker label="c" value={v} onCommit={() => {}} />
        </>
      )
    }
    render(<Owner />)
    fireEvent.click(screen.getByRole("button", { name: "blue" }))
    expect((screen.getByRole("textbox", { name: "Hex" }) as HTMLInputElement).value).toBe("#0000ff")
  })

  it("Escape asks to cancel, stops there and is prevented; without a handler it does nothing", () => {
    const { area, onCancel } = setup()
    const seen = vi.fn()
    document.addEventListener("keydown", seen)
    expect(fireEvent.keyDown(area, { key: "Escape" })).toBe(false)
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(seen).not.toHaveBeenCalled()
    document.removeEventListener("keydown", seen)
    fireEvent.keyDown(area, { key: "x" })
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it("Escape without a handler is left alone", () => {
    const { area } = setup("#ff0000", { cancel: false })
    expect(fireEvent.keyDown(area, { key: "Escape" })).toBe(true)
  })

  it("has no eyedropper button where the browser has none", () => {
    setup()
    expect(screen.queryByRole("button", { name: "Pick color from screen" })).toBeNull()
  })

  describe("with an eyedropper", () => {
    const install = (open: () => Promise<{ sRGBHex: string }>) => {
      ;(window as unknown as Record<string, unknown>).EyeDropper = class {
        open = open
      }
    }

    it("uses the picked colour and commits it", async () => {
      install(async () => ({ sRGBHex: "#00ff00" }))
      const { onCommit, hex } = setup()
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Pick color from screen" })))
      expect(onCommit).toHaveBeenCalledWith("#00ff00")
      expect(hex.value).toBe("#00ff00")
    })

    it("changes nothing when it is cancelled", async () => {
      install(async () => {
        throw new Error("cancelled")
      })
      const { onCommit } = setup()
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Pick color from screen" })))
      expect(onCommit).not.toHaveBeenCalled()
    })

    it("ignores a result that is not a colour", async () => {
      install(async () => ({ sRGBHex: "nope" }))
      const { onCommit } = setup()
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Pick color from screen" })))
      expect(onCommit).not.toHaveBeenCalled()
    })
  })
})

describe("CustomColorPane", () => {
  const pane = () => {
    const onLive = vi.fn()
    const onCommit = vi.fn()
    const onCancel = vi.fn()
    const view = render(
      <CustomColorPane label="Pane" start="#ff0000" onLive={onLive} onCommit={onCommit} onCancel={onCancel} />
    )
    return {
      onLive,
      onCommit,
      onCancel,
      view,
      area: screen.getByRole("slider", { name: "Saturation and brightness" })
    }
  }

  it("reports previews and commits", () => {
    const { area, onLive, onCommit, view } = pane()
    press(area, "ArrowLeft")
    expect(onLive).toHaveBeenLastCalledWith("#ff0303")
    press(area, "Enter")
    expect(onCommit).toHaveBeenCalledTimes(1)
    view.unmount() // nothing uncommitted: no extra commit
    expect(onCommit).toHaveBeenCalledTimes(1)
  })

  it("saves a colour that was never committed when the owner lets go of it", () => {
    const { area, onCommit, view } = pane()
    press(area, "ArrowLeft")
    expect(onCommit).not.toHaveBeenCalled()
    view.unmount()
    expect(onCommit).toHaveBeenCalledWith("#ff0303")
  })

  it("Escape forgets the uncommitted colour before it cancels", () => {
    const { area, onCommit, onCancel, view } = pane()
    press(area, "ArrowLeft")
    press(area, "Escape")
    expect(onCancel).toHaveBeenCalledTimes(1)
    view.unmount()
    expect(onCommit).not.toHaveBeenCalled()
  })

  it("works without a live listener", () => {
    const onCommit = vi.fn()
    render(<CustomColorPane label="Pane" start="#ff0000" onCommit={onCommit} onCancel={() => {}} />)
    press(screen.getByRole("slider", { name: "Saturation and brightness" }), "ArrowLeft")
    expect(screen.getByRole("textbox", { name: "Hex" })).toHaveValue("#ff0303")
  })
})
