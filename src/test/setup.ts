// Preloaded by bunfig.toml after vite-syntax.ts and dom-setup.ts, so the Vite-only spellings in the app code load.
// jest-dom is not here: it pulls in @testing-library/dom, which must be loaded after the DOM exists (see dom.ts).
import "@/app/i18n" // real English strings, so tests assert what users see
import { cleanup } from "@testing-library/react"
import { afterEach, vi } from "bun:test"
import { installApp } from "@/app/session/install"
import { unstubAllGlobals } from "./globals"

// jsdom had no `matchMedia`, which the app reads as the phone layout; happy-dom has one. Tests that want another
// layout stub it (`stubGlobal("matchMedia", ...)`), the rest keep the phone default.
Object.defineProperty(globalThis, "matchMedia", { value: undefined, configurable: true, writable: true })

// Bun has a real `Worker`; the RAW preview pool would start one that cannot decode. Tests that want the pool stub
// their own (`stubGlobal("Worker", ...)`), the rest decode on the main thread.
Object.defineProperty(globalThis, "Worker", { value: undefined, configurable: true, writable: true })

// The tests run in a browser (happy-dom): give the engine its ports as the app does at start.
installApp()

afterEach(() => {
  cleanup()
  vi.restoreAllMocks() // Vitest's `restoreMocks: true`
  unstubAllGlobals()
})
