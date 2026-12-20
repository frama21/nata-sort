import { expect, test, type Page } from "@playwright/test"

// Same OPFS stand-in for the native folder picker as folder-color.spec.ts.
const FOLDER = "e2e-custom-color"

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
    const canvas = new OffscreenCanvas(64, 48)
    canvas.getContext("2d")!.fillRect(0, 0, 64, 48)
    const file = await dir.getFileHandle("photo_1.png", { create: true })
    const writable = await file.createWritable()
    await writable.write(await canvas.convertToBlob({ type: "image/png" }))
    await writable.close()
  }, FOLDER)
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("img", { name: "photo_1.png" })).toBeVisible()
})

/** A JSON file of the project folder, read from disk (null while it is not there). */
const readJson = <T>(page: Page, name: string) =>
  page.evaluate(
    async ([folder, name]) => {
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
      try {
        return JSON.parse(await (await (await dir.getFileHandle(name)).getFile()).text()) as T
      } catch {
        return null
      }
    },
    [FOLDER, name] as const
  )

type Db = { folders: { name: string; color: string }[] }
type CatalogOnDisk = { schemaVersion: number; files: Record<string, { colorLabel: string | null }> }
const folderColor = (page: Page) => readJson<Db>(page, ".nata-sort-db.json").then(db => db?.folders[0]?.color)
const labels = (page: Page) =>
  readJson<CatalogOnDisk>(page, ".creative-suite.json").then(c =>
    c ? Object.values(c.files).map(f => f.colorLabel ?? null) : null
  )

const addFolder = async (page: Page, name: string) => {
  const input = page.getByRole("textbox", { name: "Add folder" })
  await input.fill(name)
  await input.press("Enter")
  await expect(page.getByRole("button", { name: `Actions for ${name}` })).toBeVisible()
}

const openPalette = async (page: Page, name: string) => {
  await page.getByRole("button", { name: `Actions for ${name}` }).click()
  await page.getByRole("menuitem", { name: "Change color" }).click()
  await expect(page.getByRole("dialog", { name: "Change color" })).toBeVisible()
}

/** The custom cell of the folder palette (the catalog panel has one too). */
const paletteCell = (page: Page) =>
  page.getByRole("dialog", { name: "Change color" }).getByRole("button", { name: "Custom color" })

const typeHex = async (page: Page, hex: string) => {
  const field = page.getByRole("textbox", { name: "Hex" })
  await field.fill(hex)
  await field.press("Enter")
}

test("a custom folder colour typed as hex is saved in the project database and painted", async ({ page }) => {
  await addFolder(page, "Best")
  await expect.poll(() => folderColor(page)).toBe("bg-folder-1")

  await openPalette(page, "Best")
  await paletteCell(page).click()
  await expect(page.getByRole("button", { name: "Back to palette" })).toBeVisible()
  await typeHex(page, "#14B8A6")
  await expect.poll(() => folderColor(page)).toBe("#14b8a6")

  // The popover stays open on a custom commit; Back returns to the grid with the cell filled and selected.
  await page.getByRole("button", { name: "Back to palette" }).click()
  await expect(page.getByRole("button", { name: "Custom color #14b8a6" })).toHaveAttribute("data-selected", "true")
  await expect(page.getByRole("button", { name: "Sort to Best" }).locator("span[aria-hidden]")).toHaveCSS(
    "background-color",
    "rgb(20, 184, 166)"
  )
})

test("Escape leaves the picker and keeps the committed colour; the second Escape closes the popover", async ({
  page
}) => {
  await addFolder(page, "Best")
  await expect.poll(() => folderColor(page)).toBe("bg-folder-1")
  await openPalette(page, "Best")
  await paletteCell(page).click()
  await typeHex(page, "#123456")
  await expect.poll(() => folderColor(page)).toBe("#123456")

  await page.keyboard.press("Escape")
  await expect(page.getByRole("radiogroup", { name: "Change color" })).toBeVisible()
  await expect.poll(() => folderColor(page)).toBe("#123456")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog", { name: "Change color" })).toBeHidden()
})

test("a custom label chosen in the picker is written to the catalog as schema version 2", async ({ page }) => {
  await addFolder(page, "Best") // the catalog is written once a folder exists
  await page.getByRole("button", { name: "Custom color" }).click()
  await typeHex(page, "#14b8a6")
  await expect.poll(() => labels(page)).toEqual(["#14b8a6"])
  expect((await readJson<CatalogOnDisk>(page, ".creative-suite.json"))!.schemaVersion).toBe(2)
  await expect(page.getByRole("button", { name: "Custom color #14b8a6" })).toHaveAttribute("data-selected", "true")

  // Escape closes the picker; the committed label stays.
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog", { name: "Custom color" })).toBeHidden()
  await expect.poll(() => labels(page)).toEqual(["#14b8a6"])
})

// A reload stands in for closing and reopening (closing saves a directory handle to IndexedDB, which crashes the
// bundled Chromium for OPFS handles; see catalog.spec.ts).
test("the custom folder colour comes back after a reload", async ({ page }) => {
  await addFolder(page, "Best")
  await openPalette(page, "Best")
  await paletteCell(page).click()
  await typeHex(page, "#14b8a6")
  await expect.poll(() => folderColor(page)).toBe("#14b8a6")
  await page.mouse.click(5, 5) // clicking away closes the popover and keeps the colour
  await expect(page.getByRole("dialog", { name: "Change color" })).toBeHidden()

  await page.reload() // the project reopens by itself from its URL
  await expect(page.getByRole("button", { name: "Sort to Best" }).first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Sort to Best" }).first().locator("span[aria-hidden]")).toHaveCSS(
    "background-color",
    "rgb(20, 184, 166)"
  )
})
