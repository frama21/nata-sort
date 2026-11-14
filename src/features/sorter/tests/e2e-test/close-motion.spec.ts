import { existsSync } from "node:fs"
import { expect, test, type Page } from "@playwright/test"

// Closing a project shows the start screen, whose Recent projects list reads a directory handle back
// from IndexedDB. Playwright's bundled Chromium (153) crashes the whole browser on that read for OPFS
// handles, so this spec runs in the system Google Chrome (like recent-projects.spec.ts) and is skipped
// where it isn't installed.
const CHROME = process.env.CHROME_PATH ?? "/opt/google/chrome/chrome"
test.skip(!existsSync(CHROME), `needs Google Chrome at ${CHROME} (set CHROME_PATH)`)
test.use({ launchOptions: { executablePath: CHROME } })

const FOLDER = "e2e-close-motion"

const openProject = async (page: Page) => {
  await page.addInitScript(folder => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle(folder, { create: true })
  }, FOLDER)
  await page.goto("/")
  await page.evaluate(async folder => {
    const root = await navigator.storage.getDirectory()
    await root.removeEntry(folder, { recursive: true }).catch(() => {})
    const dir = await root.getDirectoryHandle(folder, { create: true })
    for (let i = 1; i <= 3; i++) {
      const canvas = new OffscreenCanvas(64, 48)
      canvas.getContext("2d")!.fillRect(0, 0, 64, 48)
      const writable = await (await dir.getFileHandle(`photo_${i}.png`, { create: true })).createWritable()
      await writable.write(await canvas.convertToBlob({ type: "image/png" }))
      await writable.close()
    }
  }, FOLDER)
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("img", { name: "photo_1.png" })).toBeVisible()
  // Let the entrance finish so the exit is the only thing animating the panels.
  await expect(page.locator(".animate-welcome-out")).toHaveCount(0)
}

test("closing a project plays the workspace exit before returning to the start screen", async ({ page }) => {
  await openProject(page)

  // The exit lasts ~200 ms, too short to poll for: watch the DOM from before the click.
  const seen = page.evaluate(
    () =>
      new Promise<{ fading: boolean; inert: boolean }>(resolve => {
        const timer = setTimeout(() => resolve({ fading: false, inert: false }), 4000)
        new MutationObserver(() => {
          // The whole workspace fades out (200 ms); its panels are inert meanwhile.
          const fading = document.querySelector("[inert].animate-fade-out")
          if (fading?.querySelector("nav")) {
            clearTimeout(timer)
            resolve({ fading: true, inert: true })
          }
        }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class", "inert"] })
      })
  )
  await page.getByRole("button", { name: "Close project" }).click()
  expect(await seen).toEqual({ fading: true, inert: true })

  await expect(page.getByRole("button", { name: "Open folder" })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Sort folders" })).toHaveCount(0)
})

test("with Reduce motion on, closing a project still fades out and returns to the start screen", async ({
  page
}) => {
  // "Reduce motion" is an app setting (not the OS one); the fade stays, only slides and scales stop.
  await page.addInitScript(() => localStorage.setItem("nata-sort-reduce-motion", "true"))
  await openProject(page)
  await expect(page.locator("html")).toHaveAttribute("data-reduce-motion", "true")
  await page.getByRole("button", { name: "Close project" }).click()
  await expect(page.getByRole("button", { name: "Open folder" })).toBeVisible()
})
