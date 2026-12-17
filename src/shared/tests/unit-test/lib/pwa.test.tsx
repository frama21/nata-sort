import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "bun:test"
import { stubGetter, stubGlobal } from "@/test/globals"
import { resetModules } from "@/test/modules"

/** A service worker whose state the tests drive. */
class FakeWorker extends EventTarget {
  state = "installing"
  postMessage = vi.fn()
  setState(state: string) {
    this.state = state
    this.dispatchEvent(new Event("statechange"))
  }
}
class FakeRegistration extends EventTarget {
  installing: FakeWorker | null = null
  waiting: FakeWorker | null = null
  update = vi.fn().mockResolvedValue(undefined)
}
class FakeContainer extends EventTarget {
  controller: object | null = null
  registration = new FakeRegistration()
  register = vi.fn(() => Promise.resolve(this.registration))
}
let sw: FakeContainer

// Fresh module state (started / reloading flags) for every test. The stores are re-imported
// together so the store under test and the ones it reads are the same instances.
const load = async () => {
  resetModules()
  return {
    ...(await import("@/shared/stores/pwa.store")),
    ...(await import("@/shared/stores/save.store")),
    ...(await import("@/shared/stores/status.store")),
    ...(await import("@/shared/components/feedback/UpdateBanner"))
  }
}

/** Lets the mocked `register()` promise settle. */
const settle = () => act(() => Promise.resolve())

beforeEach(() => {
  process.env.PROD = "true" // Vite's import.meta.env.PROD; bun reads it from process.env
  sw = new FakeContainer()
  Object.defineProperty(navigator, "serviceWorker", { value: sw, configurable: true })
  stubGlobal("matchMedia", () => ({ matches: false }))
})

describe("registerPwa", () => {
  it("registers the worker once, however many times it is called", async () => {
    const { registerPwa } = await load()
    registerPwa()
    registerPwa()
    await settle()
    expect(sw.register).toHaveBeenCalledTimes(1)
    expect(sw.register).toHaveBeenCalledWith("/sw.js")
  })

  it("does not register outside production", async () => {
    process.env.PROD = ""
    const { registerPwa } = await load()
    registerPwa()
    await settle()
    expect(sw.register).not.toHaveBeenCalled()
  })

  it("on the first install it announces offline use once and shows no update banner", async () => {
    const { registerPwa, usePwaStore, useStatusStore } = await load()
    registerPwa()
    await settle()
    const worker = new FakeWorker()
    sw.registration.installing = worker
    sw.registration.dispatchEvent(new Event("updatefound"))
    worker.setState("installed")
    worker.setState("activated")
    expect(useStatusStore.getState().statuses).toHaveLength(1)
    expect(usePwaStore.getState().updateReady).toBe(false)
  })

  it("a new version installed under a running one waits for the user", async () => {
    sw.controller = {}
    const { registerPwa, usePwaStore, useStatusStore } = await load()
    registerPwa()
    await settle()
    const worker = new FakeWorker()
    sw.registration.installing = worker
    sw.registration.dispatchEvent(new Event("updatefound"))
    worker.setState("installed")
    expect(usePwaStore.getState().updateReady).toBe(true)
    expect(useStatusStore.getState().statuses).toHaveLength(0)
  })

  it("keeps the install prompt for the button and drops it after use or install", async () => {
    const { registerPwa, usePwaStore, promptInstall } = await load()
    registerPwa()
    const prompt = vi.fn().mockResolvedValue(undefined)
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: "dismissed" })
    })
    window.dispatchEvent(event)
    expect(usePwaStore.getState().installEvent as unknown).toBe(event)

    await promptInstall() // dismissing is not an error
    expect(prompt).toHaveBeenCalledOnce()
    expect(usePwaStore.getState().installEvent).toBeNull()

    window.dispatchEvent(new Event("appinstalled"))
    expect(usePwaStore.getState().installed).toBe(true)
  })
})

describe("applyUpdate", () => {
  const withWaitingUpdate = async () => {
    sw.controller = {}
    sw.registration.waiting = new FakeWorker()
    const modules = await load()
    modules.registerPwa()
    await settle()
    return modules
  }

  it("flags a worker that was already waiting when the page opened", async () => {
    const { usePwaStore } = await withWaitingUpdate()
    expect(usePwaStore.getState().updateReady).toBe(true)
  })

  it("waits while a save is running, then asks the worker to take over once", async () => {
    const { applyUpdate, useSaveStore } = await withWaitingUpdate()
    useSaveStore.setState({ pending: 1 })
    applyUpdate()
    expect(sw.registration.waiting!.postMessage).not.toHaveBeenCalled()

    useSaveStore.setState({ pending: 0 })
    applyUpdate()
    applyUpdate()
    expect(sw.registration.waiting!.postMessage).toHaveBeenCalledTimes(1)
    expect(sw.registration.waiting!.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" })
  })

  it("reloads only the tab that asked, and only once control changes", async () => {
    const reload = vi.fn()
    stubGlobal("location", { reload })
    const { applyUpdate } = await withWaitingUpdate()
    sw.dispatchEvent(new Event("controllerchange")) // another tab updated
    expect(reload).not.toHaveBeenCalled()

    applyUpdate()
    sw.dispatchEvent(new Event("controllerchange"))
    expect(reload).toHaveBeenCalledOnce()
  })
})

describe("UpdateBanner", () => {
  it("shows once an update is ready, disables Reload while saving, and hides on Later", async () => {
    const { registerPwa, usePwaStore, useSaveStore, UpdateBanner } = await load()
    registerPwa()
    render(<UpdateBanner />)
    expect(screen.queryByRole("button", { name: "Reload" })).toBeNull()

    act(() => usePwaStore.setState({ updateReady: true }))
    expect(screen.getByRole("button", { name: "Reload" })).toBeEnabled()

    act(() => useSaveStore.setState({ pending: 1 }))
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled()
    act(() => useSaveStore.setState({ pending: 0 }))

    await userEvent.click(screen.getByRole("button", { name: "Later" }))
    expect(screen.queryByRole("button", { name: "Reload" })).toBeNull()
  })
})

describe("registerPwa upkeep", () => {
  /** Registers with `setInterval` captured, so the hourly check can be run by hand. */
  const registerWithTimer = async () => {
    let tick = () => {}
    stubGlobal("setInterval", (fn: () => void) => {
      tick = fn
      return 0
    })
    stubGetter(navigator, "onLine", () => true)
    const modules = await load()
    modules.registerPwa()
    await settle()
    return { ...modules, tick: () => tick() }
  }

  it("logs a failed install prompt instead of throwing", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const { registerPwa, usePwaStore, promptInstall } = await load()
    registerPwa()
    const failure = new Error("blocked")
    const event = Object.assign(new Event("beforeinstallprompt"), {
      prompt: vi.fn().mockRejectedValue(failure),
      userChoice: Promise.resolve({ outcome: "dismissed" })
    })
    window.dispatchEvent(event)
    await promptInstall()
    expect(error).toHaveBeenCalledWith("[PWA] Install prompt failed:", failure)
    expect(usePwaStore.getState().installEvent).toBeNull()
    await promptInstall() // nothing left to show
    expect(error).toHaveBeenCalledOnce()
  })

  it("logs a failed registration", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const failure = new Error("no worker")
    sw.register = vi.fn(() => Promise.reject(failure))
    const { registerPwa } = await load()
    registerPwa()
    await settle()
    expect(error).toHaveBeenCalledWith("[PWA] Service worker registration failed:", failure)
  })

  it("asks for a new version every hour, but only while online, and ignores a failed check", async () => {
    const { tick } = await registerWithTimer()
    tick()
    expect(sw.registration.update).toHaveBeenCalledTimes(1)

    sw.registration.update.mockRejectedValueOnce(new Error("offline"))
    tick()
    await settle()

    stubGetter(navigator, "onLine", () => false)
    tick()
    expect(sw.registration.update).toHaveBeenCalledTimes(2)
  })

  it("checks again when the user returns to a tab left open for a while", async () => {
    await registerWithTimer()
    const now = Date.now()
    const show = () => {
      stubGetter(document, "visibilityState", () => "visible")
      document.dispatchEvent(new Event("visibilitychange"))
    }
    show() // just opened: too soon
    expect(sw.registration.update).not.toHaveBeenCalled()

    const clock = vi.spyOn(Date, "now").mockReturnValue(now + 11 * 60 * 1000)
    stubGetter(document, "visibilityState", () => "hidden")
    document.dispatchEvent(new Event("visibilitychange")) // leaving does not count
    expect(sw.registration.update).not.toHaveBeenCalled()

    show()
    expect(sw.registration.update).toHaveBeenCalledTimes(1)
    show() // the clock was reset by the check
    expect(sw.registration.update).toHaveBeenCalledTimes(1)
    clock.mockRestore()
  })

  it("waits for the load event while the page is still loading", async () => {
    stubGetter(document, "readyState", () => "loading")
    const { registerPwa } = await load()
    registerPwa()
    await settle()
    expect(sw.register).not.toHaveBeenCalled()

    window.dispatchEvent(new Event("load"))
    await settle()
    expect(sw.register).toHaveBeenCalledOnce()
  })
})
