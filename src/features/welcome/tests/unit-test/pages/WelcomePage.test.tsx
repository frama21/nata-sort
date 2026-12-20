import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "bun:test"
import { useSyncExternalStore } from "react"
import { RouterProvider, createMemoryRouter } from "react-router"

import { makeFs, makePhoto } from "@/test/sorter-views-fakes"
import { waitUntil } from "@/test/wait"
import { cameFromWelcome } from "@/shared/lib/route-state"
import type { FileSystemHook } from "@/shared/types/file-system.types"

import { WelcomePage } from "../../../pages/WelcomePage"

// The session is a store the test drives, so the page re-renders as it does under the app's session layout.
const session = { state: makeFs(), listeners: new Set<() => void>() }
const subscribe = (listener: () => void) => {
  session.listeners.add(listener)
  return () => session.listeners.delete(listener)
}
const update = (patch: Partial<FileSystemHook>) =>
  act(() => {
    session.state = { ...session.state, ...patch }
    session.listeners.forEach(l => l())
  })

const Page = () => <WelcomePage session={useSyncExternalStore(subscribe, () => session.state)} />

const mount = () => {
  const router = createMemoryRouter(
    [
      { path: "/", Component: Page },
      { path: "/project/:projectId?", element: <p>Project page</p> }
    ],
    { initialEntries: ["/"] }
  )
  render(<RouterProvider router={router} />)
  return router
}

const photos = [makePhoto("a.jpg")]
const here = (router: ReturnType<typeof mount>) => router.state.location.pathname

beforeEach(() => {
  session.state = makeFs()
})

describe("WelcomePage", () => {
  it("shows the start screen and passes the session's actions to it", async () => {
    mount()
    fireEvent.click(screen.getByRole("button", { name: "Open folder" }))
    expect(session.state.loadDirectory).toHaveBeenCalled()
    await update({ isLoading: true })
    expect(screen.getByRole("button", { name: "Reading folder…" })).toBeInTheDocument()
  })

  it("moves to the project's own URL, telling that page the start screen handed over", async () => {
    const router = mount()
    await update({ photos, projectName: "Holiday", projectId: "p1" })
    await waitUntil(() => expect(here(router)).toBe("/project/p1"))
    expect(cameFromWelcome(router.state.location.state)).toBe(true)
    expect(session.state.closeProject).not.toHaveBeenCalled()
  })

  it("waits for the project's id before moving", async () => {
    const router = mount()
    await update({ photos, projectName: "Holiday" })
    expect(here(router)).toBe("/")
    await update({ projectId: "p1" })
    await waitUntil(() => expect(here(router)).toBe("/project/p1"))
  })

  it("closes a project that is still open when the page appears (Back from its URL)", async () => {
    session.state = makeFs({ photos, projectName: "Holiday", projectId: "p1" })
    const router = mount()
    expect(session.state.closeProject).toHaveBeenCalled()
    expect(here(router)).toBe("/")
    // Once it is closed, the next project that opens moves on as usual.
    await update({ photos: [], projectName: null, projectId: null })
    await update({ photos, projectName: "Trip", projectId: "p2" })
    await waitUntil(() => expect(here(router)).toBe("/project/p2"))
  })
})
