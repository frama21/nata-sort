import { act, render, renderHook, screen } from "@testing-library/react"
import { describe, expect, it, afterEach } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"

import { useTheme } from "../../providers"
import { AppProviders, ThemeProvider } from "../../providers"

// `resetModules()` in another file gives later files their own copy of the globals helper, so undo the stubs here.
afterEach(unstubAllGlobals)

const wrapper = ({ children }: { children: React.ReactNode }) => <ThemeProvider>{children}</ThemeProvider>

describe("ThemeProvider", () => {
  it("reads stored choices, ignoring invalid ones", () => {
    localStorage.setItem("nata-sort-theme", "light")
    localStorage.setItem("nata-sort-accent", "kala")
    localStorage.setItem("nata-sort-reduce-motion", "true")
    const { result } = renderHook(() => useTheme(), { wrapper })
    expect(result.current).toMatchObject({ theme: "light", accent: "kala", reduceMotion: true })
    localStorage.setItem("nata-sort-theme", "system")
    localStorage.setItem("nata-sort-accent", "pink")
    const again = renderHook(() => useTheme(), { wrapper })
    expect(again.result.current).toMatchObject({ theme: "dark", accent: "nata" })
    localStorage.clear()
  })

  it("applies the choices to <html>, stores them, and follows --surface-1 in the theme-color meta", () => {
    const meta = document.createElement("meta")
    meta.setAttribute("name", "theme-color")
    document.head.appendChild(meta)
    document.documentElement.style.setProperty("--surface-1", "#123456")
    const { result } = renderHook(() => useTheme(), { wrapper })
    expect(meta.getAttribute("content")).toBe("#123456")
    act(() => result.current.setTheme("light"))
    act(() => result.current.setAccent("rona"))
    act(() => result.current.setReduceMotion(true))
    const root = document.documentElement
    expect(root.getAttribute("data-theme")).toBe("light")
    expect(root.getAttribute("data-accent")).toBe("rona")
    expect(root.getAttribute("data-reduce-motion")).toBe("true")
    expect(localStorage.getItem("nata-sort-theme")).toBe("light")
    expect(localStorage.getItem("nata-sort-accent")).toBe("rona")
    expect(localStorage.getItem("nata-sort-reduce-motion")).toBe("true")
    act(() => result.current.setReduceMotion(false))
    expect(root.hasAttribute("data-reduce-motion")).toBe(false)
    meta.remove()
    root.style.removeProperty("--surface-1")
    localStorage.clear()
  })

  it("falls back to the defaults, and keeps working, when storage throws", () => {
    const broken = () => {
      throw new Error("blocked")
    }
    stubGlobal("localStorage", { getItem: broken, setItem: broken })
    const { result } = renderHook(() => useTheme(), { wrapper })
    expect(result.current).toMatchObject({ theme: "dark", accent: "nata", reduceMotion: false })
    act(() => result.current.setTheme("light"))
    act(() => result.current.setAccent("kala"))
    act(() => result.current.setReduceMotion(true))
    expect(result.current).toMatchObject({ theme: "light", accent: "kala", reduceMotion: true })
  })

  it("derives the other keys from a custom storage key", () => {
    localStorage.setItem("x-accent", "rona")
    const { result } = renderHook(() => useTheme(), {
      wrapper: ({ children }) => (
        <ThemeProvider defaultTheme="light" storageKey="x-theme">
          {children}
        </ThemeProvider>
      )
    })
    expect(result.current).toMatchObject({ theme: "light", accent: "rona" })
    localStorage.clear()
  })

  it("useTheme throws outside a provider", () => {
    expect(() => renderHook(() => useTheme())).toThrow("useTheme must be used within a ThemeProvider")
  })
})

describe("AppProviders", () => {
  it("gives its children the theme", () => {
    const Probe = () => <p>{useTheme().theme}</p>
    render(
      <AppProviders>
        <Probe />
      </AppProviders>
    )
    expect(screen.getByText("dark")).toBeInTheDocument()
  })
})
