import { act, render, renderHook, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "bun:test"
import { renderToString } from "react-dom/server"

import { useActivity } from "@/shared/lib/useActivity"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"
import { useSaveStore } from "@/shared/stores/save.store"
import { useStatusStore } from "@/shared/stores/status.store"
import { stubGlobal } from "@/test/globals"

/** A matchMedia whose answer the test can flip; `listeners` shows who is subscribed. */
const fakeMedia = (matches: boolean) => {
  const listeners = new Set<() => void>()
  const mql = {
    matches,
    addEventListener: vi.fn((_: string, fn: () => void) => listeners.add(fn)),
    removeEventListener: vi.fn((_: string, fn: () => void) => listeners.delete(fn))
  }
  const matchMedia = vi.fn(() => mql)
  stubGlobal("matchMedia", matchMedia)
  return {
    mql,
    matchMedia,
    listeners,
    set: (next: boolean) => {
      mql.matches = next
      for (const fn of listeners) fn()
    }
  }
}

describe("useMediaQuery", () => {
  it("is false where media queries do not exist", () => {
    const { result } = renderHook(() => useMediaQuery("(min-width: 720px)"))
    expect(result.current).toBe(false)
  })

  it("follows the query, and stops listening when unmounted", () => {
    const media = fakeMedia(true)
    const { result, unmount } = renderHook(() => useMediaQuery("(min-width: 720px)"))
    expect(result.current).toBe(true)
    expect(media.matchMedia).toHaveBeenCalledWith("(min-width: 720px)")
    expect(media.listeners.size).toBe(1)

    act(() => media.set(false))
    expect(result.current).toBe(false)

    unmount()
    expect(media.mql.removeEventListener).toHaveBeenCalled()
    expect(media.listeners.size).toBe(0)
  })

  it("keeps one listener across re-renders instead of resubscribing each time", () => {
    const media = fakeMedia(true)
    const { rerender } = renderHook(() => useMediaQuery("(min-width: 720px)"))
    rerender()
    rerender()
    expect(media.mql.addEventListener).toHaveBeenCalledTimes(1)
    expect(media.mql.removeEventListener).not.toHaveBeenCalled()
  })

  it("moves its listener to the new query when the query changes", () => {
    const media = fakeMedia(true)
    const { rerender } = renderHook(({ q }) => useMediaQuery(q), { initialProps: { q: "(min-width: 720px)" } })
    rerender({ q: "(min-width: 1080px)" })
    expect(media.matchMedia).toHaveBeenCalledWith("(min-width: 1080px)")
    expect(media.mql.addEventListener).toHaveBeenCalledTimes(2)
    expect(media.mql.removeEventListener).toHaveBeenCalledTimes(1)
  })

  it("renders false on the server", () => {
    fakeMedia(true)
    function Probe() {
      return <span>{String(useMediaQuery("(min-width: 720px)"))}</span>
    }
    expect(renderToString(<Probe />)).toContain("false")
  })
})

describe("useActivity", () => {
  function Probe() {
    const { phase, message } = useActivity()
    return (
      <p>
        {phase}:{message ?? "-"}
      </p>
    )
  }

  it("follows the statuses and the saves in flight", () => {
    useStatusStore.setState({ statuses: [] })
    useSaveStore.setState({ pending: 0 })
    render(<Probe />)
    expect(screen.getByText("saved:-")).toBeInTheDocument()

    act(() => useSaveStore.setState({ pending: 1 }))
    expect(screen.getByText("saving:Saving…")).toBeInTheDocument()

    act(() => useStatusStore.getState().addStatus({ type: "loading", message: "Reading", icon: "file" }))
    expect(screen.getByText("loading:Reading")).toBeInTheDocument()

    act(() => {
      useStatusStore.setState({ statuses: [] })
      useSaveStore.setState({ pending: 0 })
    })
  })
})
