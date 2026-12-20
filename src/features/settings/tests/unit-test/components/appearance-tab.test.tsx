import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import i18n from "i18next"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import { waitUntil } from "@/test/wait"

import { useShortcutHints } from "@/shared/stores/shortcut-hints.store"
import { AppearanceTab } from "../../../components/AppearanceTab"
import { ThemeProvider } from "@/shared/components/theme-provider"

// `resetModules()` in another file gives later files their own copy of the globals helper, so undo the stubs here.
afterEach(unstubAllGlobals)

const renderTab = () =>
  render(
    <ThemeProvider>
      <AppearanceTab />
    </ThemeProvider>
  )

beforeEach(() => {
  localStorage.clear()
  useShortcutHints.setState({ show: true })
})

afterEach(async () => {
  localStorage.clear()
  await act(() => i18n.changeLanguage("en"))
})

describe("Settings > Appearance", () => {
  it("switches the theme and remembers it", async () => {
    const user = userEvent.setup()
    renderTab()
    await user.click(screen.getByRole("radio", { name: "Light" }))
    expect(document.documentElement.getAttribute("data-theme")).toBe("light")
    expect(localStorage.getItem("nata-sort-theme")).toBe("light")
    await user.click(screen.getByRole("radio", { name: "Dark" }))
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark")
  })

  it("picks an accent by click and moves it with the arrow keys, wrapping at both ends", async () => {
    const user = userEvent.setup()
    renderTab()
    const [nata, rona, kala] = screen.getAllByRole("radio", { name: /^(Teal|Ember|Blue)$/ })
    await user.click(rona)
    expect(document.documentElement.getAttribute("data-accent")).toBe("rona")
    expect(localStorage.getItem("nata-sort-accent")).toBe("rona")

    fireEvent.keyDown(rona, { key: "ArrowRight" })
    expect(document.documentElement.getAttribute("data-accent")).toBe("kala")
    expect(document.activeElement).toBe(kala)
    fireEvent.keyDown(kala, { key: "ArrowDown" })
    expect(document.documentElement.getAttribute("data-accent")).toBe("nata")
    expect(document.activeElement).toBe(nata)
    fireEvent.keyDown(nata, { key: "ArrowLeft" })
    expect(document.documentElement.getAttribute("data-accent")).toBe("kala")
    fireEvent.keyDown(kala, { key: "ArrowUp" })
    expect(document.documentElement.getAttribute("data-accent")).toBe("rona")
    fireEvent.keyDown(rona, { key: "a" })
    expect(document.documentElement.getAttribute("data-accent")).toBe("rona")
  })

  it("turns Reduce animations on and off", async () => {
    const user = userEvent.setup()
    renderTab()
    await user.click(screen.getByRole("switch", { name: "Reduce animations" }))
    expect(document.documentElement.getAttribute("data-reduce-motion")).toBe("true")
    expect(localStorage.getItem("nata-sort-reduce-motion")).toBe("true")
    await user.click(screen.getByRole("switch", { name: "Reduce animations" }))
    expect(document.documentElement.hasAttribute("data-reduce-motion")).toBe(false)
  })

  it("turns the shortcut hints off, and hides the switch on a touch-only screen", async () => {
    const user = userEvent.setup()
    const { unmount } = renderTab()
    await user.click(screen.getByRole("switch", { name: "Show shortcut hints" }))
    expect(useShortcutHints.getState().show).toBe(false)
    unmount()

    stubGlobal("matchMedia", (q: string) => ({
      matches: q.includes("pointer: coarse"),
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {}
    }))
    renderTab()
    expect(screen.queryByRole("switch", { name: "Show shortcut hints" })).toBeNull()
  })

  it("changes the language right away", async () => {
    renderTab()
    const trigger = screen.getByRole("combobox", { name: "Language" })
    fireEvent.pointerDown(trigger)
    fireEvent.click(trigger)
    const option = await screen.findByRole("option", { name: "Bahasa Indonesia" })
    fireEvent.pointerDown(option)
    fireEvent.pointerUp(option)
    fireEvent.click(option)
    await waitUntil(() => expect(i18n.resolvedLanguage).toBe("id"))
    expect(await screen.findByRole("combobox", { name: "Bahasa" })).toBeInTheDocument()
    expect(i18n.resolvedLanguage).toBe("id")
  })
})
