import { existsSync } from "node:fs"
import { expect, test, type Page } from "@playwright/test"
import { closeProject } from "../../../../test/e2e-helpers"

// Reopening a project saves its directory handle to IndexedDB, which crashes Playwright's bundled Chromium for
// OPFS handles (see recent-projects.spec.ts), so this spec runs in the system Google Chrome.
const CHROME = process.env.CHROME_PATH ?? "/opt/google/chrome/chrome"
test.skip(!existsSync(CHROME), `needs Google Chrome at ${CHROME} (set CHROME_PATH)`)
test.use({ launchOptions: { executablePath: CHROME } })

const FOLDER = "e2e-folder-collections"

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
  await page.getByRole("radio", { name: "Single" }).focus()
})

interface Cat {
  revision: number
  files: Record<string, { path: string }>
  collections: { id: string; name: string; fileIds: string[] }[]
}

/** The folder collections in the catalog on disk: name and member paths. */
const collections = (page: Page) =>
  page.evaluate(async folder => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
    try {
      const c = JSON.parse(
        await (await (await root.getFileHandle(".creative-suite.json")).getFile()).text()
      ) as Cat
      return c.collections.map(k => ({ name: k.name, paths: k.fileIds.map(id => c.files[id]?.path).sort() }))
    } catch {
      return null
    }
  }, FOLDER)

/** Files directly in a directory of the project ("" for the project folder). */
const filesIn = (page: Page, sub: string) =>
  page.evaluate(
    async ([folder, sub]) => {
      let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
      try {
        if (sub) dir = await dir.getDirectoryHandle(sub)
      } catch {
        return null
      }
      const out: string[] = []
      for await (const e of dir.values()) if (e.kind === "file" && e.name.endsWith(".png")) out.push(e.name)
      return out.sort()
    },
    [FOLDER, sub] as const
  )

/** Changes the catalog the way another app (RONA) would, while the project is closed. */
const editCatalog = (page: Page, change: "rename-swap" | "rename" | "delete") =>
  page.evaluate(
    async ([folder, change]) => {
      const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
      const handle = await root.getFileHandle(".creative-suite.json")
      const c = JSON.parse(await (await handle.getFile()).text()) as Omit<Cat, "files"> & {
        files: Record<string, unknown>
      }
      if (change === "delete") c.collections = []
      else if (change === "rename") c.collections[0].name = "Best"
      else {
        // Renamed to Best; photo_2 (at the root) added; the copy of photo_1 taken out.
        c.files.p2 = {
          path: "photo_2.png",
          size: 1,
          mtime: 0,
          fp: "1:a:b:c",
          rating: 0,
          colorLabel: null,
          flag: null,
          keywords: []
        }
        c.collections[0].name = "Best"
        c.collections[0].fileIds = ["p2"]
      }
      c.revision += 1
      const w = await handle.createWritable()
      await w.write(JSON.stringify(c))
      await w.close()
    },
    [FOLDER, change] as const
  )

const closeAndReopen = async (page: Page, edit: () => Promise<void>) => {
  await closeProject(page)
  await expect(page.getByRole("button", { name: "Open folder" })).toBeVisible()
  await edit()
  await page.getByRole("button", { name: "Open folder" }).click()
}

test("a sort folder is a collection whose members are the files in it", async ({ page }) => {
  await expect.poll(() => collections(page)).toEqual([{ name: "Keep", paths: [] }])
  await page.keyboard.press("1")
  await expect.poll(() => collections(page)).toEqual([{ name: "Keep", paths: ["Keep/photo_1.png"] }])
  await page.keyboard.press("Control+z")
  await expect.poll(() => collections(page)).toEqual([{ name: "Keep", paths: [] }])
})

test("another app's changes are applied after a required confirmation", async ({ page }) => {
  await page.keyboard.press("1")
  await expect.poll(() => collections(page)).toEqual([{ name: "Keep", paths: ["Keep/photo_1.png"] }])

  await closeAndReopen(page, () => editCatalog(page, "rename-swap"))
  const dialog = page.getByRole("dialog", { name: "Changes from another app" })
  await expect(dialog).toContainText("Keep → Best")
  await dialog.getByRole("button", { name: "Apply 3 changes" }).click()

  await expect(page.getByRole("button", { name: "Sort to Best" }).first()).toBeVisible()
  await expect(dialog).toBeHidden()
  expect(await filesIn(page, "Keep")).toBeNull()
  expect(await filesIn(page, "Best")).toEqual(["photo_2.png"]) // copied in; the photo_1 copy was deleted
  expect(await filesIn(page, "")).toEqual(["photo_1.png", "photo_2.png", "photo_3.png"])
  await expect.poll(() => collections(page)).toEqual([{ name: "Best", paths: ["Best/photo_2.png"] }])
})

test("closing the confirmation closes the project and changes nothing", async ({ page }) => {
  await page.keyboard.press("1")
  await expect.poll(() => collections(page)).toEqual([{ name: "Keep", paths: ["Keep/photo_1.png"] }])

  await closeAndReopen(page, () => editCatalog(page, "delete"))
  const dialog = page.getByRole("dialog", { name: "Changes from another app" })
  await expect(dialog).toContainText("Remove from the sort folders")
  await dialog.getByRole("button", { name: "Close project" }).click()

  await expect(page.getByRole("button", { name: "Open folder" })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  expect(await filesIn(page, "Keep")).toEqual(["photo_1.png"])
  expect(await collections(page)).toEqual([])
})

test("renaming a folder that holds a subfolder moves the whole tree", async ({ page }) => {
  await page.keyboard.press("1")
  await expect.poll(() => collections(page)).toEqual([{ name: "Keep", paths: ["Keep/photo_1.png"] }])
  await page.evaluate(async folder => {
    const keep = await (
      await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
    ).getDirectoryHandle("Keep")
    const w = await (
      await (await keep.getDirectoryHandle("exports", { create: true })).getFileHandle("out.png", { create: true })
    ).createWritable()
    await w.write("png")
    await w.close()
  }, FOLDER)

  await closeAndReopen(page, () => editCatalog(page, "rename"))
  const dialog = page.getByRole("dialog", { name: "Changes from another app" })
  await expect(dialog).toContainText("Keep → Best")
  await dialog.getByRole("button", { name: /^Apply/ }).click()

  await expect(page.getByRole("button", { name: "Sort to Best" }).first()).toBeVisible()
  expect(await filesIn(page, "Keep")).toBeNull()
  expect(await filesIn(page, "Best")).toEqual(["photo_1.png"])
  const moved = await page.evaluate(async folder => {
    const best = await (
      await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
    ).getDirectoryHandle("Best")
    return (await (await best.getDirectoryHandle("exports")).getFileHandle("out.png")).name
  }, FOLDER)
  expect(moved).toBe("out.png")
})
