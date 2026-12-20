import { existsSync } from "node:fs"
import { expect, test, type Page } from "@playwright/test"
import { closeProject, openFilter } from "../../../../test/e2e-helpers"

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

// The filter is the top bar's Filter button, which opens a menu of the filters; it works in the grid and the single
// view alike. While it is on the Filter button wears a dot, and Reset sits beside the menu's title.
const toGrid = (page: Page) => page.getByRole("radio", { name: "Grid" }).click()
const closeMenu = (page: Page) => page.keyboard.press("Escape")
/** The photos in view: what the filmstrip lists (the single view, from 720 px). */
const inView = (page: Page) => page.getByRole("listbox", { name: "Photo filmstrip" }).getByRole("option")

test("a rating filter narrows the view: the current photo follows, arrows stay inside", async ({ page }) => {
  const menu = await openFilter(page)
  await expect(menu.getByRole("button", { name: "Reset" })).toBeHidden() // nothing to reset yet
  await expect(page.locator('[data-slot="filter-dot"]')).toHaveCount(0)
  await menu.getByRole("radio", { name: "3+ stars" }).click()
  await expect(menu.getByRole("button", { name: "Reset" })).toBeVisible() // beside the title
  await closeMenu(page)
  await expect(page.locator('[data-slot="filter-dot"]')).toBeVisible() // the Filter button says a filter is on
  await expect(inView(page)).toHaveCount(1)
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible() // the current photo moved into view
  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible() // nothing else to go to
  await page.keyboard.press("ArrowLeft")
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible()

  // Clearing its rating takes it out of the filter, but it stays until you move on.
  await page.keyboard.press("Shift+3")
  await expect(inView(page)).toHaveCount(1)
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible()
})

test("no match shows the empty state, and Reset brings every photo back", async ({ page }) => {
  await toGrid(page)
  const menu = await openFilter(page)
  await menu.getByRole("radio", { name: "Picked" }).click()
  await closeMenu(page)
  await expect(page.getByRole("heading", { name: "No photos match" })).toBeVisible()

  await page.getByRole("button", { name: "Reset filters" }).click()
  await expect(page.getByRole("heading", { name: "No photos match" })).toBeHidden()
  await expect(page.getByRole("button", { name: "photo_1.png", exact: true })).toBeVisible()
})

test("Unsorted follows the sorting, and the grid shows only what is in view", async ({ page }) => {
  const menu = await openFilter(page)
  await menu.getByRole("button", { name: "Unsorted" }).click()
  await closeMenu(page)
  await page.keyboard.press("1") // sorts photo_1 into Keep (shortcut 1) and moves on
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible()
  await expect(inView(page)).toHaveCount(2)

  await toGrid(page)
  await expect(page.getByRole("button", { name: "photo_1.png", exact: true })).toHaveCount(0)
})

test("a folder chip shows only the photos sorted into it, and choosing it turns Unsorted off", async ({
  page
}) => {
  await page.keyboard.press("1") // photo_1 into Keep
  await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible()
  let menu = await openFilter(page)
  await menu.getByRole("button", { name: "Unsorted" }).click()
  await expect(inView(page)).toHaveCount(2)
  await menu.getByRole("group", { name: "Folder" }).getByRole("button", { name: "Keep" }).click()
  await expect(menu.getByRole("button", { name: "Unsorted" })).toHaveAttribute("aria-pressed", "false")
  await closeMenu(page)
  await expect(inView(page)).toHaveCount(1)
  await toGrid(page)
  await expect(page.getByRole("button", { name: "photo_1.png", exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "photo_3.png", exact: true })).toHaveCount(0)
  menu = await openFilter(page)
  await menu.getByRole("group", { name: "Folder" }).getByRole("button", { name: "Keep" }).click()
  await closeMenu(page)
  await expect(page.getByRole("button", { name: "photo_3.png", exact: true })).toBeVisible()
})

test("the filter is kept for the project and gone for another one", async ({ page }) => {
  const menu = await openFilter(page)
  await menu.getByRole("button", { name: "Unsorted" }).click()
  await closeMenu(page)
  await closeProject(page)
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("button", { name: "Sort to Keep" }).first()).toBeVisible()
  const reopened = await openFilter(page)
  await expect(reopened.getByRole("button", { name: "Unsorted" })).toHaveAttribute("aria-pressed", "true")
})
