import { afterEach, describe, expect, it } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import { resetModules } from "@/test/modules"

// `resetModules()` in another file gives later files their own copy of the globals helper, so undo the stubs here.
afterEach(unstubAllGlobals)

const root = document.documentElement

/** Evaluates `theme-init.ts` afresh against whatever storage and DOM the test prepared. */
const run = async () => {
  resetModules()
  await import("@/app/theme-init")
}

afterEach(() => {
  localStorage.clear()
  for (const a of ["data-theme", "data-accent", "data-reduce-motion"]) root.removeAttribute(a)
  document.head.querySelector('meta[name="theme-color"]')?.remove()
})

describe("theme-init", () => {
  it("sets dark and the NATA accent when nothing is stored", async () => {
    await run()
    expect(root.getAttribute("data-theme")).toBe("dark")
    expect(root.getAttribute("data-accent")).toBe("nata")
    expect(root.hasAttribute("data-reduce-motion")).toBe(false)
  })

  it("applies stored light, accent and Reduce motion, and colours the theme-color meta", async () => {
    document.head.insertAdjacentHTML("beforeend", '<meta name="theme-color" content="#000">')
    localStorage.setItem("nata-sort-theme", "light")
    localStorage.setItem("nata-sort-accent", "kala")
    localStorage.setItem("nata-sort-reduce-motion", "true")
    await run()
    expect(root.getAttribute("data-theme")).toBe("light")
    expect(root.getAttribute("data-accent")).toBe("kala")
    expect(root.getAttribute("data-reduce-motion")).toBe("true")
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe("#fafafa")
  })

  it("treats a stored system theme as dark, and an unknown accent as NATA", async () => {
    document.head.insertAdjacentHTML("beforeend", '<meta name="theme-color" content="#000">')
    localStorage.setItem("nata-sort-theme", "system")
    localStorage.setItem("nata-sort-accent", "pink")
    await run()
    expect(root.getAttribute("data-theme")).toBe("dark")
    expect(root.getAttribute("data-accent")).toBe("nata")
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe("#232323")
  })

  it("never throws: unreadable storage leaves dark", async () => {
    stubGlobal("localStorage", {
      clear: () => {},
      getItem: () => {
        throw new Error("blocked")
      }
    })
    await run()
    expect(root.getAttribute("data-theme")).toBe("dark")
  })
})
