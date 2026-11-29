import { expect, test, type Page } from "@playwright/test"

// Same OPFS stand-in for the native folder picker as sorting-flow.spec.ts.
const FOLDER = "e2e-large"
const COUNT = 2000
const name = (i: number) => `photo_${String(i).padStart(4, "0")}.png`

test.beforeEach(async ({ page }) => {
  test.setTimeout(180_000)
  await page.addInitScript(folder => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle(folder, { create: true })
  }, FOLDER)
  await page.goto("/")
  await page.evaluate(
    async ([folder, count]) => {
      const root = await navigator.storage.getDirectory()
      await root.removeEntry(folder, { recursive: true }).catch(() => {})
      const dir = await root.getDirectoryHandle(folder, { create: true })
      const canvas = new OffscreenCanvas(64, 48)
      canvas.getContext("2d")!.fillRect(0, 0, 64, 48)
      const blob = await canvas.convertToBlob({ type: "image/png" })
      for (let i = 1; i <= count; i++) {
        const file = await dir.getFileHandle(`photo_${String(i).padStart(4, "0")}.png`, { create: true })
        const writable = await file.createWritable()
        await writable.write(blob)
        await writable.close()
      }
    },
    [FOLDER, COUNT] as const
  )
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("img", { name: name(1) })).toBeVisible({ timeout: 120_000 })
})

/** Thumbnail open buttons in the DOM (the photo's name is their label). */
const mounted = (page: Page) => page.getByRole("button", { name: /^photo_\d{4}\.png$/ }).count()

test("the grid keeps its DOM bounded and reaches the last photo", async ({ page }) => {
  await page.getByRole("radio", { name: "Grid" }).click()
  await expect(page.getByRole("button", { name: name(1), exact: true })).toBeVisible()
  expect(await mounted(page)).toBeLessThan(200)

  await page
    .locator('[data-slot="scroll-area-viewport"]')
    .first()
    .evaluate(el => el.scrollTo(0, el.scrollHeight))
  const last = page.getByRole("button", { name: name(COUNT), exact: true })
  await expect(last).toBeVisible()
  expect(await mounted(page)).toBeLessThan(200)

  await last.click()
  await expect(page.getByRole("img", { name: name(COUNT) })).toBeVisible()
})

test("the filmstrip keeps its DOM bounded, follows the keys and reaches the last photo", async ({ page }) => {
  const strip = page.getByRole("listbox")
  expect(await strip.getByRole("option").count()).toBeLessThan(80)

  for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("img", { name: name(41) })).toBeVisible()
  await expect(strip.getByRole("option", { name: name(41) })).toBeInViewport()
  await expect(strip.getByRole("option", { name: name(41) })).toHaveAttribute("aria-selected", "true")

  await strip.evaluate(el => el.parentElement!.scrollTo({ left: el.scrollWidth }))
  const last = strip.getByRole("option", { name: name(COUNT) })
  await expect(last).toBeVisible()
  expect(await strip.getByRole("option").count()).toBeLessThan(80)
  await last.click()
  await expect(page.getByRole("img", { name: name(COUNT), exact: true }).first()).toBeVisible()
  await expect(last).toHaveAttribute("aria-selected", "true")
})
