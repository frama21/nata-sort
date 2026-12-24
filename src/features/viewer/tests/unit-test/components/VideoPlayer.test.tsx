import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"

import { configureCore, resetCore, type VideoPlayerState } from "@/core/ports"
import { stubGetter, unstubAllGlobals } from "@/test/globals"
import { makePhoto } from "@/test/sorter-views-fakes"

import { ContentViewer } from "../../../components"

type Props = Parameters<typeof ContentViewer>[0]

const player = { play: vi.fn(), pause: vi.fn(), seek: vi.fn(), step: vi.fn(), setVolume: vi.fn(), close: vi.fn() }
let tell: (state: VideoPlayerState) => void
let opened: string[] = []
let fullscreenElement: Element | null = null

beforeEach(() => {
  vi.useFakeTimers()
  opened = []
  fullscreenElement = null
  for (const spy of Object.values(player)) spy.mockClear()
  configureCore({
    decoder: {
      rawDimensions: async () => null,
      decodeRaw: async () => null,
      rawThumbnail: async () => null,
      openVideo: (file, _surface, onState) => {
        opened.push(file.name)
        tell = onState
        return player
      }
    }
  })
  URL.createObjectURL = (f: Blob) => `blob:${(f as File).name}`
  stubGetter(document, "fullscreenElement", () => fullscreenElement)
  stubGetter(document, "fullscreenEnabled", () => true)
})

afterEach(() => {
  vi.useRealTimers()
  unstubAllGlobals()
  resetCore()
})

const props = (name: string, over: Partial<Props> = {}): Props => ({
  photo: makePhoto(name, "video"),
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

const start = (name = "m.avi", over: Partial<Props> = {}) => {
  const given = props(name, over)
  const view = render(<ContentViewer {...given} />)
  act(() => void vi.advanceTimersByTime(120))
  return { given, ...view }
}
const state = (over: Partial<VideoPlayerState> = {}) =>
  act(() => tell({ status: "ready", playing: false, time: 0, duration: 100, ...over }))
const box = () => screen.getByRole("group", { name: "Video player" })
const button = (name: string) => screen.getByRole("button", { name })
const slider = (name: string) => screen.getByRole("slider", { name }) as HTMLInputElement

describe("video the browser cannot play", () => {
  it("goes to the app's player at once for a container browsers do not open, and releases it", () => {
    const { unmount } = start()
    expect(document.querySelector("video")).toBeNull()
    expect(opened).toEqual(["m.avi"])
    expect(screen.getByLabelText("Loading…")).toBeInTheDocument()
    expect(button("Play")).toBeDisabled()
    unmount()
    expect(player.close).toHaveBeenCalled()
  })

  it("does not start a player for a file that is skipped at once", () => {
    const view = render(<ContentViewer {...props("a.avi")} />)
    view.rerender(<ContentViewer {...props("b.avi")} />)
    act(() => void vi.advanceTimersByTime(120))
    expect(opened).toEqual(["b.avi"])
  })

  it.each([
    ["gives an error", (video: HTMLVideoElement) => fireEvent.error(video)],
    ["has no picture", (video: HTMLVideoElement) => fireEvent.loadedMetadata(video)]
  ])("takes over when the browser's video %s", (_, happen) => {
    start("m.mp4")
    happen(document.querySelector("video")!)
    act(() => void vi.advanceTimersByTime(120))
    expect(opened).toEqual(["m.mp4"])
    expect(document.querySelector("video")).toBeNull()
  })

  it("leaves a video with a picture to the browser", () => {
    start("m.mp4")
    const video = document.querySelector("video")!
    Object.defineProperty(video, "videoWidth", { value: 640 })
    fireEvent.loadedMetadata(video)
    expect(document.querySelector("video")).not.toBeNull()
  })

  it("says that this device does not support a codec, with nothing to try again", () => {
    start()
    state({ status: "failed", reason: "unsupported", codec: "hevc" })
    expect(screen.getByRole("alert")).toHaveTextContent("This device does not support this format")
    expect(screen.getByRole("alert")).toHaveTextContent("It uses HEVC")
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull()
  })

  it("leaves the codec out when it has no name for it", () => {
    start()
    state({ status: "failed", reason: "unsupported" })
    expect(screen.getByRole("alert")).toHaveTextContent("The file can still be sorted.")
  })

  it("notes a sound this device cannot decode, and turns the sound controls off", () => {
    start()
    state({ soundUnsupported: "aac" })
    expect(screen.getByRole("status", { name: "" })).toHaveTextContent("does not support the sound format (AAC)")
    expect(button("Unmute")).toBeDisabled()
    expect(slider("Volume")).toBeDisabled()
  })

  it("says a damaged file could not be played, and tries again on request", () => {
    start()
    state({ status: "failed", reason: "damaged" })
    expect(screen.getByRole("alert")).toHaveTextContent("This video could not be played")
    fireEvent.click(button("Try again"))
    act(() => void vi.advanceTimersByTime(120))
    expect(opened).toHaveLength(2)
  })

  it("plays, pauses, seeks and changes the volume with its controls", () => {
    start()
    state()
    expect(box()).toHaveTextContent("0:00 / 1:40")
    fireEvent.click(button("Play"))
    expect(player.play).toHaveBeenCalled()
    state({ playing: true, time: 65.4 })
    expect(box()).toHaveTextContent("1:05 / 1:40")
    fireEvent.click(button("Pause"))
    expect(player.pause).toHaveBeenCalled()
    fireEvent.click(box().querySelector("canvas")!)
    expect(player.pause).toHaveBeenCalledTimes(2)
    expect(document.activeElement).toBe(box())

    fireEvent.change(slider("Seek"), { target: { value: "30" } })
    expect(player.seek).toHaveBeenLastCalledWith(30)
    slider("Seek").focus()
    fireEvent.pointerUp(slider("Seek"))
    expect(document.activeElement).toBe(box())

    fireEvent.change(slider("Volume"), { target: { value: "0.5" } })
    expect(player.setVolume).toHaveBeenLastCalledWith(0.5)
    fireEvent.click(button("Mute"))
    expect(player.setVolume).toHaveBeenLastCalledWith(0)
    expect(slider("Volume").value).toBe("0")
    fireEvent.click(button("Unmute"))
    expect(player.setVolume).toHaveBeenLastCalledWith(0.5)
    fireEvent.pointerUp(slider("Volume"))
  })

  it("steps a frame back and forward, and fills the seek bar to where it is", () => {
    start()
    state({ time: 25 })
    fireEvent.click(button("Previous frame"))
    fireEvent.click(button("Next frame"))
    expect(player.step.mock.calls).toEqual([[-1], [1]])
    expect(slider("Seek").style.getPropertyValue("--to")).toBe("25%")
  })

  it("keeps Space and the arrows for itself while it has the focus; other keys reach the sorter", () => {
    const { given } = start()
    state({ time: 50 })
    fireEvent.keyDown(box(), { key: " " })
    fireEvent.keyDown(box(), { key: "ArrowRight" })
    fireEvent.keyDown(box(), { key: "ArrowLeft" })
    fireEvent.keyDown(box(), { key: "ArrowDown" })
    fireEvent.keyDown(box(), { key: "ArrowUp" })
    expect(player.play).toHaveBeenCalledTimes(1)
    expect(player.seek.mock.calls).toEqual([[55], [45]])
    expect(player.setVolume).toHaveBeenCalledWith(0.9)
    fireEvent.keyDown(button("Mute"), { key: " " })
    fireEvent.keyDown(slider("Seek"), { key: "ArrowRight" })
    expect(player.play).toHaveBeenCalledTimes(1)
    expect(player.seek).toHaveBeenCalledTimes(2)
    fireEvent.keyDown(slider("Seek"), { key: " " })
    expect(player.play).toHaveBeenCalledTimes(2)
    expect(given.onNavigate).not.toHaveBeenCalled()

    fireEvent.keyDown(box(), { key: "a" })
    expect(given.onAssign).toHaveBeenCalledWith(1, "a")
    fireEvent.keyDown(box(), { key: "ArrowRight", ctrlKey: true })
    expect(player.seek).toHaveBeenCalledTimes(2)
  })

  it("goes full screen and back", async () => {
    start()
    state()
    const request = vi.fn(async () => {})
    const exit = vi.fn(async () => {
      throw new Error("no")
    })
    box().requestFullscreen = request
    document.exitFullscreen = exit
    fireEvent.click(button("Full screen"))
    expect(request).toHaveBeenCalled()
    fullscreenElement = box()
    act(() => void document.dispatchEvent(new Event("fullscreenchange")))
    fireEvent.click(button("Exit full screen"))
    expect(exit).toHaveBeenCalled()
  })

  it("stands its controls above the marks laid over the photo", () => {
    start("m.avi", { overlay: <span>marks</span> })
    expect(box().className).toContain("pb-24")
  })

  it("has nothing to press where the platform gives no player", () => {
    configureCore({
      decoder: {
        rawDimensions: async () => null,
        decodeRaw: async () => null,
        rawThumbnail: async () => null,
        openVideo: () => null as never
      }
    })
    start()
    fireEvent.click(button("Mute"))
    expect(button("Play")).toBeDisabled()
  })
})
