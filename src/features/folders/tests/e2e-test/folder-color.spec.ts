import { expect, test } from "@playwright/test"

// Same OPFS stand-in for the native folder picker as sorting-flow.spec.ts.
const FOLDER = "e2e-folder-color"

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

test("the folder colour popover closes with Escape", async ({ page }) => {
  const input = page.getByRole("textbox", { name: "Add folder" })
  await input.fill("Best")
  await input.press("Enter")
  await expect(page.getByRole("button", { name: "Actions for Best" })).toBeVisible()

  await page.getByRole("button", { name: "Actions for Best" }).click()
  await page.getByRole("menuitem", { name: "Change color" }).click()
  const popover = page.getByRole("dialog", { name: "Change color" })
  await expect(popover).toBeVisible()

  await page.keyboard.press("Escape")
  await expect(popover).toBeHidden()
})
