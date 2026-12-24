import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "bun:test"

import { stubGlobal } from "@/test/globals"
import { makePhoto } from "@/test/sorter-views-fakes"
import { waitUntil } from "@/test/wait"

import { ContentViewer } from "../../../components"
import { LOUPE_SIZE } from "../../../constants"
import { resetCore } from "@/core/ports"
import type { PhotoFile } from "@/core/project"

stubGlobal(
  "URL",
  Object.assign(URL, { createObjectURL: (f: File) => `blob:${f.name}`, revokeObjectURL: () => {} })
)

type Props = Parameters<typeof ContentViewer>[0]

const jpg = makePhoto("a.jpg")

const baseProps = (over: Partial<Props> = {}): Props => ({
  photo: jpg,
  currentIndex: 1,
  totalPhotos: 3,
  currentFolder: null,
  rawPreviewUrl: null,
  rawFailed: false,
  warmUrls: [],
  onNavigate: vi.fn(),
  onAssign: vi.fn(),
  onJumpUnsorted: vi.fn(),
  onUndo: vi.fn(),
  onPreviewError: vi.fn(),
  onRetryRaw: vi.fn(),
  ...over
})

const setup = (over: Partial<Props> = {}) => {
  const props = baseProps(over)
  const view = render(<ContentViewer {...props} />)
  const again = (next: Partial<Props>) => view.rerender(<ContentViewer {...props} {...next} />)
  return { props, again, ...view }
}

/** The main preview image of the photo with this name. */
const preview = (name: string) => screen.getByAltText(name) as HTMLImageElement

/** Fires `load` on the image and waits until the decode promise has let the photo show. */
const finishLoad = async (img: HTMLImageElement) => {
  fireEvent.load(img)
  await act(() => new Promise(resolve => setImmediate(resolve)))
}

const press = (key: string, init: KeyboardEventInit = {}) => fireEvent.keyDown(window, { key, ...init })

beforeEach(() => {
  resetCore() // a platform player another test file left in place would take the videos over
  vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(() => Promise.resolve())
})

describe("ContentViewer: what is shown", () => {
  it("says there is no photo to display", () => {
    setup({ photo: null })
    expect(screen.getByText("No photo to display")).toBeInTheDocument()
  })

  it("shows the file name with its format and sort status, and the folder it went to", () => {
    const { again } = setup()
    expect(screen.getByText("a.jpg")).toBeInTheDocument()
    expect(screen.getByText("JPEG")).toBeInTheDocument()
    expect(screen.getByText("Not sorted")).toBeInTheDocument()
    again({ currentFolder: { name: "Keep", color: "bg-folder-1" } })
    expect(screen.getByText("Keep")).toBeInTheDocument()
    expect(screen.queryByText("Not sorted")).toBeNull()
  })

  it("hides the photo until it has loaded and decoded", async () => {
    setup()
    const img = preview("a.jpg")
    expect(img.className).toContain("opacity-0")
    await finishLoad(img)
    expect(img.className).not.toContain("opacity-0")
  })

  it("does not show a photo that was removed from the page before its decode finished", async () => {
    setup()
    const img = preview("a.jpg")
    let finish = () => {}
    vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(
      () => new Promise<void>(resolve => (finish = resolve))
    )
    fireEvent.load(img)
    img.remove()
    await act(async () => {
      finish()
      await new Promise(resolve => setImmediate(resolve))
    })
    expect(img.className).toContain("opacity-0")
  })

  it("still shows a photo whose decode fails", async () => {
    setup()
    vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(() => Promise.reject(new Error("x")))
    const img = preview("a.jpg")
    await finishLoad(img)
    expect(img.className).not.toContain("opacity-0")
  })

  it("decodes the photos around this one ahead of time, ignoring a failure", () => {
    const decode = vi
      .spyOn(HTMLImageElement.prototype, "decode")
      .mockImplementation(() => Promise.reject(new Error("x")))
    setup({ warmUrls: ["blob:next", "blob:prev"] })
    expect(decode).toHaveBeenCalledTimes(2)
  })

  describe("warm-up queue", () => {
    /** Decodes that stay pending until the test settles them; `started` lists their URLs in call order. */
    const controlled = () => {
      const started: string[] = []
      const settle: Array<() => void> = []
      vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(function (this: HTMLImageElement) {
        started.push(this.getAttribute("src") ?? "")
        return new Promise<void>(resolve => settle.push(resolve))
      })
      return { started, settle }
    }
    const flush = () => act(() => new Promise<void>(resolve => setImmediate(resolve)))

    it("decodes in order, two at a time, and starts the next one when a decode ends", async () => {
      const { started, settle } = controlled()
      setup({ warmUrls: ["blob:1", "blob:2", "blob:3", "blob:4"] })
      expect(started).toEqual(["blob:1", "blob:2"])
      settle[0]()
      await flush()
      expect(started).toEqual(["blob:1", "blob:2", "blob:3"])
      settle[1]()
      settle[2]()
      await flush()
      expect(started).toEqual(["blob:1", "blob:2", "blob:3", "blob:4"])
    })

    it("skips the items that have not started when the window moves, and the new window waits for the free slots", async () => {
      const { started, settle } = controlled()
      const { again } = setup({ warmUrls: ["blob:1", "blob:2", "blob:3"] })
      again({ warmUrls: ["blob:9", "blob:8"] })
      expect(started).toEqual(["blob:1", "blob:2"]) // the two old decodes still hold both slots
      settle[0]()
      await flush()
      expect(started).toEqual(["blob:1", "blob:2", "blob:9"])
      settle[1]()
      settle[2]()
      await flush()
      expect(started).toEqual(["blob:1", "blob:2", "blob:9", "blob:8"]) // blob:3 was never started
    })

    it("does not decode a photo again while it stays in the window: only the new edge is decoded", async () => {
      const { started, settle } = controlled()
      const { again } = setup({ warmUrls: ["blob:1", "blob:2"] })
      settle[0]()
      settle[1]()
      await flush()
      again({ warmUrls: ["blob:2", "blob:3"] })
      await flush()
      expect(started).toEqual(["blob:1", "blob:2", "blob:3"])
    })

    it("decodes the same photos again at every step when warmOnce is off (big photos)", async () => {
      const { started, settle } = controlled()
      const { again } = setup({ warmUrls: ["blob:1", "blob:2"], warmOnce: false })
      settle[0]()
      settle[1]()
      await flush()
      again({ warmUrls: ["blob:2", "blob:3"], warmOnce: false })
      await flush()
      expect(started).toEqual(["blob:1", "blob:2", "blob:2", "blob:3"])
    })

    it("decodes a failed warm-up again, and forgets the oldest ones after twelve", async () => {
      const started: string[] = []
      let fail = true
      vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(function (this: HTMLImageElement) {
        started.push(this.getAttribute("src") ?? "")
        return fail ? Promise.reject(new Error("decode failed")) : Promise.resolve()
      })
      const { again } = setup({ warmUrls: ["blob:1"] })
      await flush()
      fail = false
      again({ warmUrls: ["blob:1", "blob:2"] })
      await flush()
      expect(started).toEqual(["blob:1", "blob:1", "blob:2"]) // blob:1 failed, so it is tried again
      for (let i = 3; i <= 14; i++) {
        again({ warmUrls: [`blob:${i}`] })
        await flush()
      }
      again({ warmUrls: ["blob:1", "blob:14"] }) // blob:1 was forgotten, blob:14 is still remembered
      await flush()
      expect(started.slice(-1)).toEqual(["blob:1"])
    })

    it("does not start over when the same URLs arrive in a new array", () => {
      const { started } = controlled()
      const { again } = setup({ warmUrls: ["blob:1"] })
      again({ warmUrls: ["blob:1"] })
      expect(started).toEqual(["blob:1"])
    })
  })

  it("keeps the previous photo under a loading chip until the next one has loaded", async () => {
    const { again } = setup()
    await finishLoad(preview("a.jpg"))
    again({ photo: makePhoto("b.jpg") })
    const held = document.querySelector<HTMLImageElement>("img[aria-hidden]")
    expect(held?.getAttribute("src")).toBe("blob:a.jpg")
    expect(screen.getByText("Loading…")).toBeInTheDocument()
    await finishLoad(preview("b.jpg"))
    expect(screen.queryByText("Loading…")).toBeNull()
    expect(document.querySelector("img[aria-hidden]")).toBeNull()
  })

  it("lets go of the held photo when its own URL no longer loads", async () => {
    const { again } = setup()
    await finishLoad(preview("a.jpg"))
    again({ photo: makePhoto("b.jpg") })
    fireEvent.error(document.querySelector("img[aria-hidden]")!)
    expect(document.querySelector("img[aria-hidden]")).toBeNull()
  })

  it("holds nothing under a video", async () => {
    const { again } = setup()
    await finishLoad(preview("a.jpg"))
    again({ photo: makePhoto("m.mp4", "video") })
    expect(document.querySelector("video")).not.toBeNull()
    expect(document.querySelector("img[aria-hidden]")).toBeNull()
  })

  it("plays a video, and says so with a retry when this browser cannot play its format", () => {
    setup({ photo: makePhoto("m.mp4", "video") })
    const video = document.querySelector("video")!
    expect(video.getAttribute("src")).toBe("blob:m.mp4")
    fireEvent.error(video)
    expect(screen.getByRole("alert")).toHaveTextContent("This device does not support this format")
    expect(screen.getByRole("alert")).toHaveTextContent("The file can still be sorted")
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull()
  })

  it("says a HEIC this device cannot decode is not supported", () => {
    const nef = makePhoto("a.heic")
    const heic = { ...nef, format: { ...nef.format, previewable: false, decoder: "heic" as const } }
    setup({ photo: heic, rawFailed: true, rawUnsupported: true })
    expect(screen.getByRole("alert")).toHaveTextContent("This device does not support this format")
    expect(screen.getByRole("alert")).toHaveTextContent("The file can still be sorted.")
  })

  it("handles a HEIC like a RAW, without calling it one", () => {
    const nef = makePhoto("a.heic")
    const heic = { ...nef, format: { ...nef.format, previewable: false, decoder: "heic" as const } }
    const { again, props } = setup({ photo: heic })
    expect(screen.getByText("Preparing the preview…")).toBeInTheDocument()
    expect(screen.queryByText("Decoding RAW…")).toBeNull()
    again({ photo: heic, rawFailed: true })
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(props.onRetryRaw).toHaveBeenCalledWith("a.heic")
  })
})

describe("ContentViewer: load errors", () => {
  it("recreates the preview URL twice, then shows the error with a retry that starts over", () => {
    const { props } = setup()
    fireEvent.error(preview("a.jpg"))
    fireEvent.error(preview("a.jpg"))
    expect(props.onPreviewError).toHaveBeenCalledTimes(2)
    expect(props.onPreviewError).toHaveBeenCalledWith("a.jpg")
    expect(screen.queryByRole("alert")).toBeNull()

    fireEvent.error(preview("a.jpg"))
    expect(screen.getByRole("alert")).toHaveTextContent("It may be damaged")
    expect(props.onPreviewError).toHaveBeenCalledTimes(2)

    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(props.onPreviewError).toHaveBeenCalledTimes(3)
    expect(screen.queryByRole("alert")).toBeNull()
    fireEvent.error(preview("a.jpg"))
    expect(props.onPreviewError).toHaveBeenCalledTimes(4)
  })

  it("fails a RAW preview at once, without a retry button", () => {
    const raw = makePhoto("r.nef", "raw")
    const { props } = setup({ photo: raw, rawPreviewUrl: "blob:preview" })
    fireEvent.error(preview("r.nef"))
    expect(screen.getByRole("alert")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull()
    expect(props.onPreviewError).not.toHaveBeenCalled()
  })

  it("clears the error when another photo comes up", () => {
    const { again } = setup()
    for (let i = 0; i < 3; i++) fireEvent.error(preview("a.jpg"))
    expect(screen.getByRole("alert")).toBeInTheDocument()
    again({ photo: makePhoto("b.jpg") })
    expect(screen.queryByRole("alert")).toBeNull()
  })
})

describe("ContentViewer: placeholder while loading", () => {
  const placeholder = () => document.querySelector('img[src="blob:thumb"]') as HTMLImageElement | null

  it("shows the thumbnail, blurred and hidden from readers, with the loading chip, until the photo is decoded", async () => {
    setup({ placeholderUrl: "blob:thumb" })
    expect(placeholder()).not.toBeNull()
    expect(placeholder()!.alt).toBe("")
    expect(placeholder()!.getAttribute("aria-hidden")).toBe("true")
    expect(placeholder()!.className).toContain("blur")
    expect(screen.getByText("Loading…")).toBeInTheDocument()
    expect(document.querySelector(".skeleton")).toBeNull()
    await finishLoad(preview("a.jpg"))
    expect(placeholder()).toBeNull()
    expect(screen.queryByText("Loading…")).toBeNull()
  })

  it("shows nothing extra without a placeholder", () => {
    setup()
    expect(placeholder()).toBeNull()
    expect(document.querySelector(".skeleton")).not.toBeNull()
    expect(screen.queryByText("Loading…")).toBeNull()
  })

  it("stands in for a RAW whose preview is not decoded yet", () => {
    setup({ photo: makePhoto("r.nef", "raw"), placeholderUrl: "blob:thumb" })
    expect(placeholder()).not.toBeNull()
    expect(screen.getByText("Decoding RAW…")).toBeInTheDocument()
  })
})

describe("ContentViewer: RAW and unsupported files", () => {
  it("shows a RAW being decoded", () => {
    setup({ photo: makePhoto("r.nef", "raw") })
    expect(screen.getByText("Decoding RAW…")).toBeInTheDocument()
    expect(screen.getByText("Reading the camera sensor, please wait")).toBeInTheDocument()
  })

  it("shows the decoding chip over the held photo while a RAW is decoded", async () => {
    const { again } = setup()
    await finishLoad(preview("a.jpg"))
    again({ photo: makePhoto("r.nef", "raw") })
    expect(screen.getByText("Decoding RAW…")).toBeInTheDocument()
    expect(document.querySelector("img[aria-hidden]")).not.toBeNull()
  })

  it("offers a retry for a RAW that failed to decode", () => {
    const { props } = setup({ photo: makePhoto("r.nef", "raw"), rawFailed: true })
    expect(screen.getByText("Preview unavailable")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(props.onRetryRaw).toHaveBeenCalledWith("r.nef")
  })

  it("only names the format of a file with no preview", () => {
    setup({ photo: makePhoto("x.xyz", "other") })
    expect(screen.getByText("Preview unavailable")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull()
  })

  it("shows the decoded preview of a RAW", () => {
    setup({ photo: makePhoto("r.nef", "raw"), rawPreviewUrl: "blob:preview" })
    expect(preview("r.nef").getAttribute("src")).toBe("blob:preview")
  })

  it("falls back to a generic alt text for a photo with no name", () => {
    const nameless: PhotoFile = { ...jpg, name: "" }
    setup({ photo: nameless })
    expect(screen.getByAltText("Photo preview")).toBeInTheDocument()
  })
})

describe("ContentViewer: navigation buttons", () => {
  it("steps back and forth, and disables the ends", () => {
    const { props, again } = setup()
    fireEvent.click(screen.getByRole("button", { name: /Previous photo/ }))
    fireEvent.click(screen.getByRole("button", { name: /Next photo/ }))
    expect(props.onNavigate).toHaveBeenNthCalledWith(1, "prev")
    expect(props.onNavigate).toHaveBeenNthCalledWith(2, "next")
    again({ currentIndex: 0 })
    expect(screen.getByRole("button", { name: /Previous photo/ })).toBeDisabled()
    again({ currentIndex: 2 })
    expect(screen.getByRole("button", { name: /Next photo/ })).toBeDisabled()
  })
})

describe("ContentViewer: keyboard", () => {
  it("steps with the arrows and the space bar, jumps with U and undoes with Ctrl+Z", () => {
    const { props } = setup()
    press("ArrowRight")
    press("ArrowLeft")
    expect(props.onNavigate).toHaveBeenNthCalledWith(1, "next")
    expect(props.onNavigate).toHaveBeenNthCalledWith(2, "prev")
    press(" ")
    expect(props.onNavigate).toHaveBeenNthCalledWith(3, "next")
    press("u")
    press("U")
    expect(props.onJumpUnsorted).toHaveBeenCalledTimes(2)
    press("z", { ctrlKey: true })
    press("Z", { metaKey: true })
    expect(props.onUndo).toHaveBeenCalledTimes(2)
  })

  it("hands any other plain key to the folder shortcuts, in lower case", () => {
    const { props } = setup()
    press("A")
    expect(props.onAssign).toHaveBeenCalledWith(1, "a")
  })

  it("keeps reserved keys, catalog keys and modified keys out of the folder shortcuts", () => {
    const { props } = setup()
    press("ArrowRight")
    press(" ")
    press("u")
    press("p")
    press("1", { shiftKey: true, code: "Digit1" })
    press("c", { ctrlKey: true })
    press("c", { altKey: true })
    expect(props.onAssign).not.toHaveBeenCalled()
  })

  it("leaves keys alone while typing, inside a modal, or when something already handled them", () => {
    const { props } = setup()
    const input = document.body.appendChild(document.createElement("input"))
    fireEvent.keyDown(input, { key: "a" })
    const area = document.body.appendChild(document.createElement("textarea"))
    fireEvent.keyDown(area, { key: "a" })
    const modal = document.body.appendChild(document.createElement("div"))
    modal.dataset.modal = "true"
    const inner = modal.appendChild(document.createElement("button"))
    fireEvent.keyDown(inner, { key: "a" })
    const prevented = new KeyboardEvent("keydown", { key: "a", cancelable: true, bubbles: true })
    prevented.preventDefault()
    window.dispatchEvent(prevented)
    expect(props.onAssign).not.toHaveBeenCalled()
  })

  it("stops listening once it is gone", () => {
    const { props, unmount } = setup()
    unmount()
    press("ArrowRight")
    expect(props.onNavigate).not.toHaveBeenCalled()
  })
})

describe("ContentViewer: loupe and zoom", () => {
  /** Gives the image a drawn size so the cursor maths has something to measure. */
  const sizeImage = (img: HTMLImageElement, natural: { w: number; h: number } | null) => {
    img.getBoundingClientRect = () => ({ left: 100, top: 50, width: 400, height: 200 }) as DOMRect
    Object.defineProperty(img, "naturalWidth", { value: natural?.w ?? 0, configurable: true })
    Object.defineProperty(img, "naturalHeight", { value: natural?.h ?? 0, configurable: true })
  }
  // The percentage and the fit button both carry the "Reset zoom" label.
  const fit = () => screen.getAllByRole("button", { name: "Reset zoom" })[0]
  const loupe = () => document.querySelector<HTMLElement>("div[aria-hidden='true'].fixed")

  it("magnifies the spot under the cursor and hides when the cursor leaves", () => {
    setup()
    const img = preview("a.jpg")
    // The photo is 2:1 and its box too: it is drawn edge to edge.
    sizeImage(img, { w: 800, h: 400 })
    fireEvent.mouseMove(img, { clientX: 200, clientY: 100 })
    const shown = loupe()!
    expect(shown.style.backgroundImage).toContain("blob:a.jpg")
    expect(shown.style.left).toBe(`${200 - LOUPE_SIZE / 2}px`)
    fireEvent.mouseLeave(img)
    expect(loupe()).toBeNull()
  })

  it("measures the drawn photo, not its box, and shows nothing over an empty band", () => {
    setup()
    const img = preview("a.jpg")
    // A square photo in a 400 x 200 box is drawn 200 x 200, centred: the bands are 100 px wide on each side.
    sizeImage(img, { w: 1000, h: 1000 })
    fireEvent.mouseMove(img, { clientX: 150, clientY: 100 })
    expect(loupe()).toBeNull()
    fireEvent.mouseMove(img, { clientX: 300, clientY: 150 })
    expect(loupe()).not.toBeNull()
    fireEvent.mouseMove(img, { clientX: 300, clientY: 500 })
    expect(loupe()).toBeNull()
  })

  it("uses the box when the photo has no natural size yet", () => {
    setup()
    const img = preview("a.jpg")
    sizeImage(img, null)
    fireEvent.mouseMove(img, { clientX: 300, clientY: 100 })
    expect(loupe()).not.toBeNull()
  })

  it("zooms with the toolbar, hides the loupe while zoomed, and fits again", () => {
    setup()
    const img = preview("a.jpg")
    sizeImage(img, { w: 800, h: 400 })
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
    expect(fit().textContent).toBe("150%")
    fireEvent.mouseMove(img, { clientX: 200, clientY: 100 })
    expect(loupe()).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }))
    expect(fit().textContent).toBe("100%")
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
    fireEvent.click(screen.getAllByRole("button", { name: "Reset zoom" })[1])
    expect(fit().textContent).toBe("100%")
  })

  it("shows the zoom tools on a phone only while the photo is zoomed", () => {
    setup()
    const tools = () => document.querySelector<HTMLElement>("[data-slot=canvas-toolbar]")!
    expect(tools().className).toContain("max-[719px]:hidden")
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
    expect(tools().className).not.toContain("max-[719px]:hidden")
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }))
    expect(tools().className).toContain("max-[719px]:hidden")
  })

  it("lifts a fitted photo above its overlay by the photo's own shape, and not when there is no overlay or it is zoomed", () => {
    setup({ overlay: <button type="button">Marks</button> })
    const img = preview("a.jpg")
    sizeImage(img, { w: 800, h: 400 })
    fireEvent.load(img)
    expect(img.parentElement!.style.getPropertyValue("--ratio")).toBe("2")
    expect(img.style.translate).toContain("cqh")
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
    expect(img.style.translate).toBe("")
  })

  it("does not lift the photo without an overlay", () => {
    setup()
    const img = preview("a.jpg")
    fireEvent.load(img)
    expect(img.style.translate).toBe("")
  })

  it("lays its overlay over the photo's lower edge, and tells when it is zoomed so the overlay steps aside", () => {
    const onZoomedChange = vi.fn()
    setup({ overlay: <button type="button">Marks</button>, onZoomedChange })
    const overlay = () => document.querySelector<HTMLElement>("[data-slot=viewer-overlay]")!
    expect(within(overlay()).getByRole("button", { name: "Marks" })).toBeInTheDocument()
    expect(overlay().className).not.toContain("opacity-0")
    expect(onZoomedChange).toHaveBeenLastCalledWith(false)
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
    expect(onZoomedChange).toHaveBeenLastCalledWith(true)
    expect(overlay().className).toContain("opacity-0")
    expect(overlay().hasAttribute("inert")).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }))
    expect(onZoomedChange).toHaveBeenLastCalledWith(false)
    expect(overlay().className).not.toContain("opacity-0")
  })

  it("asks for the full RAW decode once per photo, when it is zoomed past 1x", () => {
    const onRequestFullRaw = vi.fn()
    const raw = makePhoto("r.nef", "raw")
    const { again } = setup({ photo: raw, rawPreviewUrl: "blob:preview", onRequestFullRaw })
    expect(onRequestFullRaw).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
    expect(onRequestFullRaw).toHaveBeenCalledTimes(1)
    expect(onRequestFullRaw).toHaveBeenCalledWith("r.nef")
    // Zooming out and in again, or a new object for the same photo, does not ask again.
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }))
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
    again({ photo: makePhoto("r.nef", "raw") })
    expect(onRequestFullRaw).toHaveBeenCalledTimes(1)
  })

  it("does not ask for a full decode of a plain image, or when no handler is given", () => {
    const onRequestFullRaw = vi.fn()
    const first = setup({ onRequestFullRaw })
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
    expect(onRequestFullRaw).not.toHaveBeenCalled()
    first.unmount()
    setup({ photo: makePhoto("r.nef", "raw"), rawPreviewUrl: "blob:preview" })
    expect(() => fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))).not.toThrow()
  })

  it("drops the loupe when another photo comes up", () => {
    const { again } = setup()
    const img = preview("a.jpg")
    sizeImage(img, { w: 800, h: 400 })
    fireEvent.mouseMove(img, { clientX: 200, clientY: 100 })
    expect(loupe()).not.toBeNull()
    again({ photo: makePhoto("b.jpg") })
    expect(loupe()).toBeNull()
  })
})

describe("ContentViewer: swiping on touch", () => {
  const touch = (target: Element, type: "touchstart" | "touchmove" | "touchend", x: number) => {
    const event = new Event(type, { bubbles: true, cancelable: true })
    const list = [{ clientX: x, clientY: 0 }]
    Object.defineProperty(event, "touches", { value: type === "touchend" ? [] : list })
    Object.defineProperty(event, "changedTouches", { value: list })
    act(() => {
      target.dispatchEvent(event)
    })
  }

  it("goes to the next photo on a swipe left and to the previous on a swipe right", async () => {
    const { props } = setup()
    const area = preview("a.jpg").parentElement!
    touch(area, "touchstart", 300)
    touch(area, "touchmove", 150)
    touch(area, "touchend", 150)
    expect(props.onNavigate).toHaveBeenLastCalledWith("next")
    touch(area, "touchstart", 100)
    touch(area, "touchend", 250)
    await waitUntil(() => expect(props.onNavigate).toHaveBeenLastCalledWith("prev"))
  })
})
