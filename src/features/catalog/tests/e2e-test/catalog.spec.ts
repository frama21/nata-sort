import { existsSync } from "node:fs"
import { expect, test, type Page } from "@playwright/test"

// Closing a project saves its directory handle to IndexedDB, which crashes Playwright's bundled Chromium
// for OPFS handles (see recent-projects.spec.ts), so this spec runs in the system Google Chrome and is
// skipped where it isn't installed.
const CHROME = process.env.CHROME_PATH ?? "/opt/google/chrome/chrome"
test.skip(!existsSync(CHROME), `needs Google Chrome at ${CHROME} (set CHROME_PATH)`)
test.use({ launchOptions: { executablePath: CHROME } })

// Same OPFS stand-in for the native folder picker as folder-safety.spec.ts.
const FOLDER = "e2e-catalog"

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
  await page.getByRole("radio", { name: "Cut" }).click()
  await page.getByRole("radio", { name: "Single" }).focus()
})

/** The catalog's file paths, read from disk. */
const catalogPaths = (page: Page) =>
  page.evaluate(async folder => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
    try {
      const text = await (await (await root.getFileHandle(".creative-suite.json")).getFile()).text()
      const c = JSON.parse(text) as {
        revision: number
        files: Record<string, { path: string; missing?: boolean }>
      }
      return {
        revision: c.revision,
        files: Object.values(c.files).map(f => ({ path: f.path, missing: f.missing }))
      }
    } catch {
      return null
    }
  }, FOLDER)

// Files are changed while the project is closed, like a user renaming them in a file manager. Closing plays a short
// exit first, so wait for the start screen: until then the project is still open and may still write.
const closeProject = async (page: Page) => {
  await page.getByRole("button", { name: "Project menu" }).click()
  await page.getByRole("menuitem", { name: "Close project" }).click()
  await expect(page.getByRole("button", { name: "Open folder" })).toBeVisible()
}

const reopen = async (page: Page) => {
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("button", { name: "Sort to Keep" }).first()).toBeVisible()
}

test("a cut moves the catalog path with the file and its undo moves it back", async ({ page }) => {
  // The new folder's collection is written (empty): no file entry until a file moves or gets a rating, label or flag.
  await expect.poll(() => catalogPaths(page).then(c => c?.files)).toEqual([])

  await page.keyboard.press("1")
  await expect.poll(() => catalogPaths(page).then(c => c?.files)).toEqual([{ path: "Keep/photo_1.png" }])
  const afterCut = await catalogPaths(page)

  await page.keyboard.press("Control+z")
  await expect.poll(() => catalogPaths(page).then(c => c?.files)).toEqual([{ path: "photo_1.png" }])
  expect((await catalogPaths(page))!.revision).toBeGreaterThan(afterCut!.revision)
})

test("a rating by shortcut creates a valid catalog that another app can read", async ({ page }) => {
  await page.keyboard.press("Shift+3")
  await page.keyboard.press("p")
  await expect
    .poll(() =>
      page.evaluate(async folder => {
        const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
        try {
          const text = await (await (await root.getFileHandle(".creative-suite.json")).getFile()).text()
          const c = JSON.parse(text) as {
            schemaVersion: number
            files: Record<string, { path: string; rating: number; flag: string | null }>
          }
          return c.schemaVersion === 2 ? Object.values(c.files).map(f => [f.path, f.rating, f.flag]) : null
        } catch {
          return null
        }
      }, FOLDER)
    )
    .toEqual([["photo_1.png", 3, "pick"]])
  // Pressing the same rating again clears it on disk.
  await page.keyboard.press("Shift+3")
  await expect.poll(async () => (await catalogPaths(page))?.revision).toBeGreaterThan(1)
})

test("a file renamed outside NATA is found again by its fingerprint when the folder is opened", async ({
  page
}) => {
  await page.keyboard.press("1")
  await expect.poll(() => catalogPaths(page).then(c => c?.files)).toEqual([{ path: "Keep/photo_1.png" }])
  await closeProject(page)
  await page.evaluate(async folder => {
    const keep = await (
      await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
    ).getDirectoryHandle("Keep")
    const handle = await keep.getFileHandle("photo_1.png")
    await (handle as unknown as { move: (name: string) => Promise<void> }).move("renamed.png")
  }, FOLDER)

  await reopen(page)
  await expect.poll(() => catalogPaths(page).then(c => c?.files)).toEqual([{ path: "Keep/renamed.png" }])
})

test("two files with the same fingerprint are asked about, not guessed", async ({ page }) => {
  await page.keyboard.press("1")
  await expect.poll(() => catalogPaths(page).then(c => c?.files)).toEqual([{ path: "Keep/photo_1.png" }])
  await closeProject(page)
  await page.evaluate(async folder => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
    const keep = await root.getDirectoryHandle("Keep")
    const file = await (await keep.getFileHandle("photo_1.png")).getFile()
    for (const [dir, name] of [
      [keep, "copy_a.png"],
      [root, "copy_b.png"]
    ] as const) {
      const w = await (await dir.getFileHandle(name, { create: true })).createWritable()
      await w.write(file)
      await w.close()
    }
    await keep.removeEntry("photo_1.png")
  }, FOLDER)

  await page.getByRole("button", { name: "Open folder" }).click() // the dialog hides the page behind it, so no reopen() check
  const dialog = page.getByRole("dialog", { name: /Which file is Keep\/photo_1.png/ })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole("radio")).toHaveCount(2)
  expect(await catalogPaths(page).then(c => c?.files)).toEqual([{ path: "Keep/photo_1.png" }]) // not guessed
  await page.screenshot({ path: "/tmp/nata-audit/e23-ambiguous-1280.png" })

  const use = dialog.getByRole("button", { name: "Use this file" })
  await expect(use).toBeDisabled()
  await dialog.getByRole("radio", { name: /copy_b\.png/ }).click()
  await expect(dialog.getByRole("radio", { name: /copy_b\.png/ })).toHaveAttribute("aria-checked", "true")
  expect(await catalogPaths(page).then(c => c?.files)).toEqual([{ path: "Keep/photo_1.png" }]) // a row only selects
  await page.screenshot({ path: "/tmp/nata-audit/e23-ambiguous-chosen-1280.png" })
  await use.click()
  await expect(dialog).toBeHidden()
  // The chosen file takes the entry over; the other one, lying in the Keep folder, then gets an entry of its own.
  await expect
    .poll(() => catalogPaths(page).then(c => c?.files))
    .toEqual([{ path: "copy_b.png" }, { path: "Keep/copy_a.png" }])
})

test("a file that is gone is marked missing and its entry stays", async ({ page }) => {
  await page.keyboard.press("1")
  await expect.poll(() => catalogPaths(page).then(c => c?.files)).toEqual([{ path: "Keep/photo_1.png" }])
  await closeProject(page)
  await page.evaluate(async folder => {
    const keep = await (
      await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
    ).getDirectoryHandle("Keep")
    await keep.removeEntry("photo_1.png")
  }, FOLDER)

  await reopen(page)
  await expect
    .poll(() => catalogPaths(page).then(c => c?.files))
    .toEqual([{ path: "Keep/photo_1.png", missing: true }])
})
