import { existsSync } from "node:fs"
import { expect, test } from "@playwright/test"

// Reopening a project saves its directory handle to IndexedDB, which crashes Playwright's bundled Chromium for
// OPFS handles (see recent-projects.spec.ts), so this spec runs in the system Google Chrome.
const CHROME = process.env.CHROME_PATH ?? "/opt/google/chrome/chrome"
test.skip(!existsSync(CHROME), `needs Google Chrome at ${CHROME} (set CHROME_PATH)`)
test.use({ launchOptions: { executablePath: CHROME } })

const FOLDER = "e2e-filter"

test.beforeEach(async ({ page }) => {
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
      const canvas = new OffscreenCanvas(64 + i, 48)
      canvas.getContext("2d")!.fillRect(0, 0, 64 + i, 48)
      const file = await dir.getFileHandle(`photo_${i}.png`, { create: true })
      const writable = await file.createWritable()
      await writable.write(await canvas.convertToBlob({ type: "image/png" }))
      await writable.close()
    }
  }, FOLDER)
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("img", { name: "photo_1.png" })).toBeVisible()
  const input = page.getByRole("textbox", { name: "Add folder" })
  await input.fill("Keep")
  await input.press("Enter")
  await expect(page.getByRole("button", { name: "Sort to Keep" }).first()).toBeVisible()
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()) // arrows must not move a radio group
  // photo_2 gets 3 stars.
  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible()
  await page.keyboard.press("Shift+3")
  await page.keyboard.press("ArrowLeft")
  await expect(page.getByRole("img", { name: "photo_1.png" })).toBeVisible()
})

// The filter lives in the grid (rows of icons); the single view only repeats its count and Reset while it is on.
const bar = (page: import("@playwright/test").Page) => page.getByRole("toolbar", { name: "Filter" })
const toGrid = (page: import("@playwright/test").Page) => page.getByRole("radio", { name: "Grid" }).click()
const toSingle = (page: import("@playwright/test").Page) => page.getByRole("radio", { name: "Single" }).click()

test("a rating filter narrows the view: the current photo follows, arrows stay inside, the count shows", async ({
  page
}) => {
  await toGrid(page)
  await expect(bar(page)).toContainText("3 of 3")
  await bar(page).getByRole("radio", { name: "3+ stars" }).click()
  await expect(bar(page)).toContainText("1 of 3")
  await toSingle(page)

  await expect(page.getByText("1 of 3")).toBeVisible()
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible() // the current photo moved into view
  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible() // nothing else to go to
  await page.keyboard.press("ArrowLeft")
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible()

  // Clearing its rating takes it out of the filter, but it stays until you move on.
  await page.keyboard.press("Shift+3")
  await expect(page.getByText("1 of 3")).toBeVisible()
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible()
})

test("no match shows the empty state, and Reset brings every photo back", async ({ page }) => {
  await toGrid(page)
  await bar(page).getByRole("radio", { name: "Picked" }).click()
  await expect(page.getByRole("heading", { name: "No photos match" })).toBeVisible()
  await expect(bar(page)).toContainText("0 of 3")

  await page.getByRole("button", { name: "Reset filters" }).click()
  await expect(page.getByRole("heading", { name: "No photos match" })).toBeHidden()
  await expect(bar(page)).toContainText("3 of 3")
})

test("Unsorted follows the sorting, and the grid shows only what is in view", async ({ page }) => {
  await toGrid(page)
  await bar(page).getByRole("button", { name: "Unsorted" }).click()
  await toSingle(page)
  await page.keyboard.press("1") // sorts photo_1 into Keep (shortcut 1) and moves on
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible()
  await expect(page.getByText("2 of 3")).toBeVisible()

  await toGrid(page)
  await expect(bar(page)).toContainText("2 of 3")
  await expect(page.getByRole("button", { name: /photo_1\.png/ })).toHaveCount(0)
})

test("the filter is kept for the project and gone for another one", async ({ page }) => {
  await toGrid(page)
  await bar(page).getByRole("button", { name: "Unsorted" }).click()
  await page.getByRole("button", { name: "Close project" }).click()
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("button", { name: "Sort to Keep" }).first()).toBeVisible()
  await toGrid(page)
  await expect(bar(page).getByRole("button", { name: "Unsorted" })).toHaveAttribute("aria-pressed", "true")
})
