import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"
import { useSyncExternalStore } from "react"
import { RouterProvider, createMemoryRouter } from "react-router"

import { mockModule, mocked } from "@/test/mock-module"
import { FROM_WELCOME } from "@/shared/lib/route-state"
import { makeFs, makePhoto } from "@/test/sorter-views-fakes"
import { waitUntil } from "@/test/wait"
import { useProjectStore } from "@/shared/stores/project.store"
import type { FileSystemHook } from "@/shared/types/file-system.types"
import { beginSave, resetSaves } from "@/core/project"
import { type RecentProject } from "@/core/recent"

// The session controller is a store the test drives, so the page re-renders as a real session would.
const session = { state: makeFs(), listeners: new Set<() => void>() }
const subscribe = (listener: () => void) => {
  session.listeners.add(listener)
  return () => session.listeners.delete(listener)
}
/** Replaces parts of the session and lets the page react. */
const update = (patch: Partial<FileSystemHook>) =>
  act(() => {
    session.state = { ...session.state, ...patch }
    session.listeners.forEach(l => l())
  })

// Bun's module registry is per file under `--parallel` (which `bun run test` uses), so nothing is put back.
await mockModule("@/core/recent/services/recent.service", () => ({
  getRecentProject: vi.fn()
}))
await mockModule("@/features/editor", () => ({
  EditorView: ({ closing }: { closing: boolean }) => <div data-testid="editor" data-closing={String(closing)} />
}))
await mockModule("@/features/welcome", () => ({
  WelcomeView: (p: {
    isLoading: boolean
    onLoadDirectory: () => void
    onOpenRecent: (id: string) => void
    onDropFolder: (handle: Promise<FileSystemHandle | null>) => void
  }) => (
    <div data-testid="welcome" data-loading={String(p.isLoading)}>
      <button onClick={p.onLoadDirectory}>load</button>
      <button onClick={() => p.onOpenRecent("r1")}>recent</button>
      <button onClick={() => p.onDropFolder(Promise.resolve(null))}>drop</button>
    </div>
  ),
  ResumeProject: (p: { name: string; busy: boolean; onResume: () => void; onBack: () => void }) => (
    <div data-testid="resume" data-busy={String(p.busy)}>
      {p.name}
      <button onClick={p.onResume}>resume</button>
      <button onClick={p.onBack}>back</button>
    </div>
  )
}))

const { ProjectPage } = await import("../../../pages/ProjectPage")
const { getRecentProject } = await import("@/core/recent")

/** The page as the app gives it the session: its state follows the test's store. */
const Page = () => <ProjectPage session={useSyncExternalStore(subscribe, () => session.state)} />

const photos = [makePhoto("a.jpg")]

/** A recent project whose folder has the given permission. */
const recent = (permission: PermissionState | "throws"): RecentProject =>
  ({
    id: "p1",
    name: "Holiday",
    handle: {
      queryPermission: async () => {
        if (permission === "throws") throw new Error("gone")
        return permission
      }
    }
  }) as unknown as RecentProject

let unmountPage = () => {}

/** The page at a URL, as the app mounts it: with the session its layout hands it. */
const mount = (path: string, state?: unknown) => {
  const router = createMemoryRouter(
    [
      { path: "/project/:projectId?", Component: Page },
      { path: "/", element: <p>Start screen page</p> },
      { path: "/elsewhere", element: <p>Elsewhere</p> }
    ],
    { initialEntries: [{ pathname: path, state }] }
  )
  unmountPage = render(<RouterProvider router={router} />).unmount
  return router
}

/** A session with a project open, as the start screen leaves it. */
const openSession = (patch: Partial<FileSystemHook> = {}) => {
  session.state = makeFs({ photos, projectName: "Holiday", projectId: "p1", ...patch })
}

const here = (router: ReturnType<typeof mount>) => router.state.location.pathname

/** Waits for the 200 ms exits (real time: the page's own timers). */
const settle = (check: () => void) => waitUntil(check, { timeout: 1500, interval: 25 })

beforeEach(() => {
  session.state = makeFs()
  useProjectStore.getState().clear()
  resetSaves()
  mocked(getRecentProject).mockReset()
  mocked(getRecentProject).mockResolvedValue(undefined)
})

afterEach(() => {
  document.getElementById("main")?.remove()
})

describe("ProjectPage: after the start screen opened a project", () => {
  it("lifts the start screen away over the workspace, then removes it", async () => {
    const main = document.body.appendChild(document.createElement("main"))
    main.id = "main"
    const scrollTo = vi.fn()
    main.scrollTo = scrollTo as unknown as typeof main.scrollTo
    openSession()
    mount("/project/p1", FROM_WELCOME)
    expect(screen.getByTestId("editor")).toBeInTheDocument()
    const welcome = screen.getByTestId("welcome")
    expect(welcome.parentElement?.hasAttribute("inert")).toBe(true)
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
    await settle(() => expect(screen.queryByTestId("welcome") === null).toBe(true))
  })

  it("passes the session's actions to the start screen while it lifts away", async () => {
    openSession()
    mount("/project/p1", FROM_WELCOME)
    fireEvent.click(screen.getByText("load"))
    fireEvent.click(screen.getByText("recent"))
    fireEvent.click(screen.getByText("drop"))
    expect(session.state.loadDirectory).toHaveBeenCalled()
    expect(session.state.openRecentProject).toHaveBeenCalledWith("r1")
    expect(session.state.openDroppedFolder).toHaveBeenCalled()
    await update({ isLoading: true })
    expect(screen.getByTestId("welcome").dataset.loading).toBe("true")
  })

  it("shows only the workspace when the project is reached any other way", () => {
    openSession()
    mount("/project/p1")
    expect(screen.getByTestId("editor")).toBeInTheDocument()
    expect(screen.queryByTestId("welcome") === null).toBe(true)
  })
})

describe("ProjectPage: an open project", () => {
  it("offers Close project in the top bar, and forgets it when the project goes away", async () => {
    openSession()
    mount("/project/p1")
    expect(useProjectStore.getState().name).toBe("Holiday")
    await update({ photos: [], projectName: null, projectId: null })
    expect(useProjectStore.getState().name).toBeNull()
    expect(screen.queryByTestId("editor") === null).toBe(true)
  })

  it("stays on the project's URL when it is already there, without reopening it", () => {
    openSession()
    const router = mount("/project/p1")
    expect(here(router)).toBe("/project/p1")
    expect(screen.getByTestId("editor").dataset.closing).toBe("false")
    expect(getRecentProject).not.toHaveBeenCalled()
  })

  it("moves to the open project's own URL when the URL names another", async () => {
    mocked(getRecentProject).mockResolvedValue(recent("granted"))
    openSession({ projectId: "p9" })
    const router = mount("/project/p1")
    await settle(() => expect(here(router)).toBe("/project/p9"))
  })
})

describe("ProjectPage: closing a project", () => {
  const open = () => {
    openSession()
    return mount("/project/p1")
  }

  it("plays the exit, then closes the project and returns to the start screen", async () => {
    const router = open()
    act(() => useProjectStore.getState().close?.())
    expect(screen.getByTestId("editor").dataset.closing).toBe("true")
    await settle(() => expect(session.state.closeProject).toHaveBeenCalled())
    await settle(() => expect(here(router)).toBe("/"))
  })

  it("asks before leaving the page, and stays or leaves as answered", async () => {
    const router = open()
    await act(async () => {
      await router.navigate("/elsewhere")
    })
    expect(screen.getByText("Leave this page?")).toBeInTheDocument()
    expect(here(router)).toBe("/project/p1")
    fireEvent.click(screen.getByRole("button", { name: "Stay" }))
    await settle(() => expect(screen.queryByText("Leave this page?") === null).toBe(true))
    expect(here(router)).toBe("/project/p1")

    await act(async () => {
      await router.navigate("/elsewhere")
    })
    fireEvent.click(screen.getByRole("button", { name: "Leave" }))
    await settle(() => expect(here(router)).toBe("/elsewhere"))
  })

  it("treats dismissing the question as staying", async () => {
    const router = open()
    await act(async () => {
      await router.navigate("/elsewhere")
    })
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })
    await settle(() => expect(screen.queryByText("Leave this page?") === null).toBe(true))
    expect(here(router)).toBe("/project/p1")
  })
})

describe("ProjectPage: the top bar's project menu", () => {
  it("offers the open project's id, a rename, and a switch that closes it and moves to the other project's URL", async () => {
    openSession()
    const router = mount("/project/p1")
    const actions = useProjectStore.getState().actions!
    expect(actions.id).toBe("p1")
    actions.rename("Trip")
    expect(session.state.renameProject).toHaveBeenCalledWith("Trip")
    // Closing ends the session (as the real one does), so the URL may then move to the other project's.
    ;(session.state.closeProject as ReturnType<typeof vi.fn>).mockImplementation(() => {
      session.state = { ...session.state, photos: [], projectName: null, projectId: null }
      session.listeners.forEach(l => l())
    })
    act(() => actions.switchTo("p2"))
    expect(session.state.closeProject).toHaveBeenCalled()
    await settle(() => expect(here(router)).toBe("/project/p2"))
  })
})

describe("ProjectPage: reopening from the URL", () => {
  it("goes back to the start screen when the project is unknown", async () => {
    const router = mount("/project/p1")
    expect(screen.getByRole("status")).toBeInTheDocument() // the splash
    await settle(() => expect(here(router)).toBe("/"))
  })

  it("reopens a folder whose permission is still granted", async () => {
    mocked(getRecentProject).mockResolvedValue(recent("granted"))
    mount("/project/p1")
    await settle(() => expect(session.state.openRecentProject).toHaveBeenCalledWith("p1"))
  })

  it("asks for a click when the permission lapsed, and resumes from it", async () => {
    mocked(getRecentProject).mockResolvedValue(recent("prompt"))
    mount("/project/p1")
    const resume = await screen.findByTestId("resume")
    expect(resume).toHaveTextContent("Holiday")
    let finish = () => {}
    mocked(session.state.openRecentProject).mockImplementation(() => new Promise<void>(r => (finish = r)))
    fireEvent.click(screen.getByText("resume"))
    expect(session.state.openRecentProject).toHaveBeenCalledWith("p1")
    expect(screen.getByTestId("resume").dataset.busy).toBe("true")
    await act(async () => finish())
    expect(screen.getByTestId("resume").dataset.busy).toBe("false")
  })

  it("treats a failing permission query as a lapsed permission", async () => {
    mocked(getRecentProject).mockResolvedValue(recent("throws"))
    mount("/project/p1")
    expect(await screen.findByTestId("resume")).toBeInTheDocument()
  })

  it("goes back to the start screen from the resume screen", async () => {
    mocked(getRecentProject).mockResolvedValue(recent("prompt"))
    const router = mount("/project/p1")
    await screen.findByTestId("resume")
    fireEvent.click(screen.getByText("back"))
    await settle(() => expect(here(router)).toBe("/"))
  })

  it("drops the resume screen once the project is open", async () => {
    mocked(getRecentProject).mockResolvedValue(recent("prompt"))
    mount("/project/p1")
    await screen.findByTestId("resume")
    await update({ photos, projectName: "Holiday", projectId: "p1" })
    expect(screen.queryByTestId("resume") === null).toBe(true)
  })

  it("ignores the answer when the page is left before it arrives", async () => {
    let answer: (value: RecentProject | undefined) => void = () => {}
    mocked(getRecentProject).mockImplementation(() => new Promise(resolve => (answer = resolve)))
    const router = mount("/project/p1")
    await act(async () => {
      await router.navigate("/")
    })
    await act(async () => answer(recent("granted")))
    expect(session.state.openRecentProject).not.toHaveBeenCalled()
  })

  it("ignores a late permission answer after the page is left", async () => {
    let grant: (value: PermissionState) => void = () => {}
    mocked(getRecentProject).mockResolvedValue({
      id: "p1",
      name: "Holiday",
      handle: { queryPermission: () => new Promise<PermissionState>(resolve => (grant = resolve)) }
    } as unknown as RecentProject)
    const router = mount("/project/p1")
    await settle(() => expect(getRecentProject).toHaveBeenCalled())
    await act(async () => {
      await router.navigate("/")
    })
    await act(async () => grant("granted"))
    expect(session.state.openRecentProject).not.toHaveBeenCalled()
  })

  it("returns to the start screen when the project fails to open", async () => {
    session.state = makeFs({ error: "Folder not found" })
    mocked(getRecentProject).mockResolvedValue(recent("prompt"))
    const router = mount("/project/p1")
    await settle(() => expect(here(router)).toBe("/"))
  })

  it("sends a bare /project to the start screen", async () => {
    const router = mount("/project")
    await settle(() => expect(here(router)).toBe("/"))
  })
})

describe("ProjectPage: leaving the tab", () => {
  const warns = () => {
    const event = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  }

  it("warns only while a write is in flight", async () => {
    openSession()
    mount("/project/p1")
    expect(warns()).toBe(false)
    await update({ sortingKeys: new Set(["a.jpg"]) })
    expect(warns()).toBe(true)
    await update({ sortingKeys: new Set() })
    expect(warns()).toBe(false)
    act(() => beginSave())
    expect(warns()).toBe(true)
  })

  it("stops warning once the page is gone", () => {
    openSession({ sortingKeys: new Set(["a.jpg"]) })
    mount("/project/p1")
    unmountPage()
    expect(warns()).toBe(false)
  })
})
