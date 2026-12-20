import { existsSync } from "node:fs"
import { expect, test, type Page } from "@playwright/test"

// Same OPFS stand-in and system Chrome as catalog.spec.ts.
const CHROME = process.env.CHROME_PATH ?? "/opt/google/chrome/chrome"
test.skip(!existsSync(CHROME), `needs Google Chrome at ${CHROME} (set CHROME_PATH)`)
test.use({ launchOptions: { executablePath: CHROME } })

const FOLDER = "e2e-catalog-follow"
const VALID = (revision: number, writer = "rona-photo") =>
  JSON.stringify({
    app: "creative-suite",
    schemaVersion: 1,
    revision,
    updatedAt: "2026-01-01T00:00:00.000Z",
    writer: { app: writer, version: "1.0.0" },
    files: {},
    collections: [],
    ext: {}
  })

/** Makes the project folder with three photos and, optionally, files written before NATA opens it. */
const prepare = async (page: Page, extra: Record<string, string> = {}) => {
  await page.addInitScript(folder => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle(folder, { create: true })
  }, FOLDER)
  await page.goto("/")
  await page.evaluate(
    async ({ folder, extra }) => {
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
      for (const [name, text] of Object.entries(extra)) {
        const w = await (await dir.getFileHandle(name, { create: true })).createWritable()
        await w.write(text)
        await w.close()
      }
    },
    { folder: FOLDER, extra }
  )
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("img", { name: "photo_1.png" })).toBeVisible()
}

const names = (page: Page) =>
  page.evaluate(async folder => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
    const out: string[] = []
    for await (const [n] of root as unknown as AsyncIterable<[string]>) out.push(n)
    return out
  }, FOLDER)

test("a damaged catalog with a valid backup: one 'Restore from backup' action, the damaged file kept aside", async ({
  page
}) => {
  await prepare(page, { ".creative-suite.json": "{ not json", ".creative-suite.json.bak": VALID(2) })
  const banner = page.getByRole("alert").filter({ hasText: "Shared catalog is damaged" })
  await expect(banner).toBeVisible()
  await expect(banner.getByRole("button", { name: "Start a new catalog" })).toHaveCount(0)

  await banner.getByRole("button", { name: "Restore from backup" }).click()
  await expect(page.getByText("Catalog restored")).toBeVisible()
  await expect(banner).toBeHidden()
  expect((await names(page)).filter(n => /^\.creative-suite\.corrupt-.+\.json$/.test(n))).toHaveLength(1)
})

test("without a valid backup the action is 'Start a new catalog'; close hides the banner", async ({ page }) => {
  await prepare(page, { ".creative-suite.json": "{ not json" })
  const banner = page.getByRole("alert").filter({ hasText: "Shared catalog is damaged" })
  await expect(banner.getByRole("button", { name: "Restore from backup" })).toHaveCount(0)
  await banner.getByRole("button", { name: "Close" }).click()
  await expect(banner).toBeHidden()
  // Nothing was written: the damaged file is still there and no copy was made.
  expect(await names(page)).toContain(".creative-suite.json")
  expect((await names(page)).filter(n => n.startsWith(".creative-suite.corrupt-"))).toEqual([])
})

test("another app's write is followed when the window is visible again", async ({ page }) => {
  await prepare(page, { ".creative-suite.json": VALID(5) })
  // RONA rates photo_1 and writes a newer revision.
  await page.evaluate(async folder => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
    const file = await (await root.getFileHandle(".creative-suite.json")).getFile()
    const c = JSON.parse(await file.text())
    c.revision += 10
    c.writer = { app: "rona-photo", version: "1.0.0" }
    c.files["id-1"] = {
      path: "photo_1.png",
      size: 1,
      mtime: 1,
      fp: "fp-1",
      rating: 4,
      colorLabel: null,
      flag: null,
      keywords: []
    }
    const w = await (await root.getFileHandle(".creative-suite.json")).createWritable()
    await w.write(JSON.stringify(c))
    await w.close()
    document.dispatchEvent(new Event("visibilitychange"))
  }, FOLDER)

  await expect(page.getByText("Catalog updated by RONA")).toBeVisible()
  await expect(page.getByRole("radio", { name: "4 stars" })).toHaveAttribute("aria-checked", "true")
})

test("a folder collection another app renamed asks first, in the required dialog", async ({ page }) => {
  await prepare(page)
  const input = page.getByRole("textbox", { name: "Add folder" })
  await input.fill("Keep")
  await input.press("Enter")
  await expect(page.getByRole("button", { name: "Sort to Keep" }).first()).toBeVisible()
  // The folder's collection is written after the file first appears: wait until it is in the file.
  await expect
    .poll(() =>
      page.evaluate(async folder => {
        const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
        const file = await root.getFileHandle(".creative-suite.json").then(
          h => h.getFile(),
          () => null
        )
        try {
          return file ? (JSON.parse(await file.text()).collections?.length ?? 0) : 0
        } catch {
          return 0 // read in the middle of a write
        }
      }, FOLDER)
    )
    .toBeGreaterThan(0)

  await page.evaluate(async folder => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
    const c = JSON.parse(await (await (await root.getFileHandle(".creative-suite.json")).getFile()).text())
    c.revision += 1
    c.writer = { app: "kala-video", version: "1.0.0" }
    c.collections[0].name = "Best"
    const w = await (await root.getFileHandle(".creative-suite.json")).createWritable()
    await w.write(JSON.stringify(c))
    await w.close()
    document.dispatchEvent(new Event("visibilitychange"))
  }, FOLDER)

  await expect(page.getByRole("dialog", { name: "Changes from another app" })).toBeVisible()
})
