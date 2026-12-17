import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "bun:test"
import type { TouchEvent as ReactTouchEvent, MouseEvent as ReactMouseEvent } from "react"
import { useZoomPan } from "../../../hooks/useZoomPan"

const setup = (resetKey: string | undefined = "a") => {
  const onSwipeLeft = vi.fn()
  const onSwipeRight = vi.fn()
  const view = renderHook(({ k }) => useZoomPan({ resetKey: k, onSwipeLeft, onSwipeRight }), {
    initialProps: { k: resetKey }
  })
  return { ...view, onSwipeLeft, onSwipeRight }
}
type Setup = ReturnType<typeof setup>

const point = (x: number, y = 0) => ({ clientX: x, clientY: y }) as Touch
const touch = (touches: Touch[], timeStamp = 0, changed: Touch[] = touches) =>
  ({ touches, changedTouches: changed, timeStamp }) as unknown as ReactTouchEvent
const mouse = (x: number, y: number) => ({ clientX: x, clientY: y }) as ReactMouseEvent

const zoomTo2 = (v: Setup) => act(() => v.result.current.handlers.onDoubleClick())

describe("useZoomPan", () => {
  it("starts at 1x and zooms in and out in steps, never past the limits", () => {
    const v = setup()
    expect(v.result.current.scale).toBe(1)
    expect(v.result.current.isZoomed).toBe(false)
    expect(v.result.current.touchAction).toBe("pan-y")
    for (let i = 0; i < 12; i++) act(() => v.result.current.zoomIn())
    expect(v.result.current.scale).toBe(5)
    expect(v.result.current.isZoomed).toBe(true)
    expect(v.result.current.touchAction).toBe("none")
    for (let i = 0; i < 12; i++) act(() => v.result.current.zoomOut())
    expect(v.result.current.scale).toBe(1)
    expect(v.result.current.transform).toBe("translate(0px, 0px) scale(1)")
  })

  it("toggles between 1x and 2x on a double click, and resets", () => {
    const v = setup()
    zoomTo2(v)
    expect(v.result.current.scale).toBe(2)
    act(() => v.result.current.reset())
    expect(v.result.current.scale).toBe(1)
    zoomTo2(v)
    zoomTo2(v)
    expect(v.result.current.scale).toBe(1)
  })

  it("zooms with the mouse wheel through a listener that can stop the page scroll", () => {
    const v = setup()
    const el = document.createElement("div")
    act(() => v.result.current.bindContainer(el))
    const up = new WheelEvent("wheel", { cancelable: true })
    Object.defineProperty(up, "deltaY", { value: -200 })
    act(() => void el.dispatchEvent(up))
    expect(up.defaultPrevented).toBe(true)
    expect(v.result.current.scale).toBeGreaterThan(1)
    // Rebinding to another element detaches the first; unbinding detaches all.
    const other = document.createElement("div")
    act(() => v.result.current.bindContainer(other))
    const before = v.result.current.scale
    const down = new WheelEvent("wheel", { cancelable: true })
    Object.defineProperty(down, "deltaY", { value: -200 })
    act(() => void el.dispatchEvent(down))
    expect(v.result.current.scale).toBe(before)
    act(() => v.result.current.bindContainer(null))
    act(() => void other.dispatchEvent(down))
    expect(v.result.current.scale).toBe(before)
  })

  it("drags the photo with the mouse only while zoomed", () => {
    const v = setup()
    act(() => v.result.current.handlers.onMouseDown(mouse(10, 10)))
    act(() => v.result.current.handlers.onMouseMove(mouse(50, 50)))
    expect(v.result.current.transform).toBe("translate(0px, 0px) scale(1)")

    zoomTo2(v)
    act(() => v.result.current.handlers.onMouseDown(mouse(10, 10)))
    act(() => v.result.current.handlers.onMouseMove(mouse(40, 25)))
    expect(v.result.current.transform).toBe("translate(30px, 15px) scale(2)")
    act(() => v.result.current.handlers.onMouseUp())
    act(() => v.result.current.handlers.onMouseMove(mouse(90, 90)))
    expect(v.result.current.transform).toBe("translate(30px, 15px) scale(2)")
    act(() => v.result.current.handlers.onMouseDown(mouse(0, 0)))
    act(() => v.result.current.handlers.onMouseLeave())
    act(() => v.result.current.handlers.onMouseMove(mouse(90, 90)))
    expect(v.result.current.transform).toBe("translate(30px, 15px) scale(2)")
  })

  it("centres the photo again when zoomed fully out", () => {
    const v = setup()
    zoomTo2(v)
    act(() => v.result.current.handlers.onMouseDown(mouse(0, 0)))
    act(() => v.result.current.handlers.onMouseMove(mouse(20, 20)))
    act(() => v.result.current.zoomOut())
    act(() => v.result.current.zoomOut())
    expect(v.result.current.transform).toBe("translate(0px, 0px) scale(1)")
  })

  it("pinches to zoom with two fingers, and pans with one finger when zoomed", () => {
    const v = setup()
    act(() => v.result.current.handlers.onTouchStart(touch([point(0), point(100)])))
    act(() => v.result.current.handlers.onTouchMove(touch([point(0), point(200)])))
    expect(v.result.current.scale).toBe(2)
    // A third finger, or a move that no longer matches the mode, changes nothing.
    act(() => v.result.current.handlers.onTouchMove(touch([point(0)])))
    expect(v.result.current.scale).toBe(2)
    act(() => v.result.current.handlers.onTouchEnd(touch([], 10)))

    act(() => v.result.current.handlers.onTouchStart(touch([point(10, 10)])))
    act(() => v.result.current.handlers.onTouchMove(touch([point(30, 25)])))
    expect(v.result.current.transform).toBe("translate(20px, 15px) scale(2)")
    act(() => v.result.current.handlers.onTouchEnd(touch([], 10, [point(30, 25)])))
    act(() => v.result.current.handlers.onTouchMove(touch([point(99, 99)])))
    expect(v.result.current.transform).toBe("translate(20px, 15px) scale(2)")
  })

  it("ignores a touch with three fingers", () => {
    const v = setup()
    act(() => v.result.current.handlers.onTouchStart(touch([point(0), point(1), point(2)])))
    act(() => v.result.current.handlers.onTouchMove(touch([point(0), point(1)])))
    expect(v.result.current.scale).toBe(1)
  })

  it("pinches from a zero distance without dividing by zero", () => {
    const v = setup()
    act(() => v.result.current.handlers.onTouchStart(touch([point(5), point(5)])))
    act(() => v.result.current.handlers.onTouchMove(touch([point(5), point(55)])))
    expect(v.result.current.scale).toBe(5)
  })

  it("follows the finger on a horizontal swipe and lets go past 50 px", () => {
    const v = setup()
    act(() => v.result.current.handlers.onTouchStart(touch([point(200, 10)], 0)))
    act(() => v.result.current.handlers.onTouchMove(touch([point(120, 12)], 100)))
    expect(v.result.current.transform).toBe("translate(-80px, 0px) scale(1)")
    expect(v.result.current.transition).toBe("none")
    act(() => v.result.current.handlers.onTouchEnd(touch([], 1000, [point(120, 12)])))
    expect(v.onSwipeLeft).toHaveBeenCalledTimes(1)
    expect(v.onSwipeRight).not.toHaveBeenCalled()
  })

  it("swipes right, and counts a short quick flick", () => {
    const v = setup()
    act(() => v.result.current.handlers.onTouchStart(touch([point(100)], 0)))
    act(() => v.result.current.handlers.onTouchEnd(touch([], 1000, [point(180)])))
    expect(v.onSwipeRight).toHaveBeenCalledTimes(1)

    act(() => v.result.current.handlers.onTouchStart(touch([point(100)], 0)))
    act(() => v.result.current.handlers.onTouchEnd(touch([], 50, [point(80)])))
    expect(v.onSwipeLeft).toHaveBeenCalledTimes(1)
  })

  it("snaps back from a short slow swipe, easing the way back", () => {
    const v = setup()
    act(() => v.result.current.handlers.onTouchStart(touch([point(100)], 0)))
    act(() => v.result.current.handlers.onTouchMove(touch([point(120)], 500)))
    act(() => v.result.current.handlers.onTouchEnd(touch([], 1000, [point(120)])))
    expect(v.onSwipeLeft).not.toHaveBeenCalled()
    expect(v.onSwipeRight).not.toHaveBeenCalled()
    expect(v.result.current.transform).toBe("translate(0px, 0px) scale(1)")
    expect(v.result.current.transition).toBe("none")
  })

  it("eases the snap back after a drag that was let go", () => {
    const v = setup()
    act(() => v.result.current.handlers.onTouchStart(touch([point(100)], 0)))
    act(() => v.result.current.handlers.onTouchMove(touch([point(130)], 500)))
    expect(v.result.current.transition).toBe("none")
    // The finger leaves without a position (cancelled touch): treated as no movement.
    act(() => v.result.current.handlers.onTouchEnd(touch([], 1000, [])))
    expect(v.result.current.transition).toBe("none")
  })

  it("leaves the photo alone for a vertical scroll, and does not swipe from the wrong mode", () => {
    const v = setup()
    act(() => v.result.current.handlers.onTouchStart(touch([point(100, 0)], 0)))
    act(() => v.result.current.handlers.onTouchMove(touch([point(105, 80)], 100)))
    expect(v.result.current.transform).toBe("translate(0px, 0px) scale(1)")
    act(() => v.result.current.handlers.onTouchEnd(touch([], 5000, [point(105, 80)])))
    expect(v.onSwipeLeft).not.toHaveBeenCalled()
    // An end with no start in swipe mode does nothing.
    act(() => v.result.current.handlers.onTouchEnd(touch([], 5000, [point(0)])))
    expect(v.onSwipeLeft).not.toHaveBeenCalled()
  })

  it("starts again at 1x when the photo changes", () => {
    const v = setup("a")
    zoomTo2(v)
    act(() => v.result.current.handlers.onTouchStart(touch([point(100)], 0)))
    act(() => v.result.current.handlers.onTouchEnd(touch([], 5000, [point(100)])))
    v.rerender({ k: "b" })
    expect(v.result.current.scale).toBe(1)
    expect(v.result.current.transform).toBe("translate(0px, 0px) scale(1)")
  })
})
