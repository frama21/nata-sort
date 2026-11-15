import { expect, test } from "@playwright/test"

// Picking a real folder needs a native picker, which Playwright can't drive, so
// the sorting flow itself is covered by unit and integration tests.
test("shows the start screen with the folder picker", async ({ page }) => {
  await page.goto("/")
  await expect(page).toHaveTitle("NATA — Local Photo & Video Sorter")
  await expect(page.getByRole("heading", { name: "NATA", level: 1 })).toBeAttached()
  await expect(page.getByRole("button", { name: "Open folder" })).toBeEnabled()
})

test("theme and language are set in the Appearance tab of the settings dialog", async ({ page }) => {
  await page.goto("/")
  const html = page.locator("html")
  await expect(html).toHaveAttribute("data-theme", "dark")
  await page.getByRole("button", { name: "Shortcuts and help" }).click()
  await page.getByRole("tab", { name: "Appearance" }).click()

  await page.getByRole("radio", { name: "Light" }).click()
  await expect(html).toHaveAttribute("data-theme", "light")

  await page.getByRole("combobox", { name: "Language" }).click()
  await page.getByRole("option", { name: "Bahasa Indonesia" }).click()
  await expect(page.getByRole("dialog", { name: "Pengaturan" })).toBeVisible()
  await expect(html).toHaveAttribute("lang", "id")
})

test("on a phone the changelog scrolls inside a fixed-height panel and stays virtualized", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  await page.getByRole("button", { name: "Shortcuts and help" }).click()
  const dialog = page.getByRole("dialog", { name: "Settings" })
  await dialog.getByRole("tab", { name: "Changelog" }).click()

  const timeline = dialog.getByRole("region", { name: "Changelog" })
  await expect(timeline.getByRole("heading", { name: /^(v\d+\.\d+\.\d+|Unreleased)$/ }).first()).toBeVisible()
  const { height, scrollHeight, mounted } = await timeline.evaluate(el => ({
    height: el.getBoundingClientRect().height,
    scrollHeight: el.scrollHeight,
    mounted: el.querySelectorAll("[data-index]").length
  }))
  expect(height).toBeLessThan(450) // bounded, not as tall as the whole changelog
  expect(scrollHeight).toBeGreaterThan(height * 3) // there is more to scroll
  expect(mounted).toBeLessThan(40) // only the visible rows (plus overscan) are in the DOM
})

test("? opens the grouped shortcut guide and Ctrl+, opens Settings; Escape closes it", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("button", { name: "Shortcuts and help" })).toBeVisible() // the app is mounted
  await page.keyboard.press("?")
  const dialog = page.getByRole("dialog", { name: "Settings" })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole("tab", { name: "Shortcuts" })).toHaveAttribute("aria-selected", "true")
  for (const group of ["Sort", "Navigate", "Select photos", "General"]) {
    await expect(dialog.getByRole("heading", { name: group })).toBeVisible()
  }
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()

  await page.keyboard.press("Control+,")
  await expect(dialog).toBeVisible()
})

test("the start screen's About link opens Settings on the About tab", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "About" }).click()
  const dialog = page.getByRole("dialog", { name: "Settings" })
  await expect(dialog.getByRole("tab", { name: "About" })).toHaveAttribute("aria-selected", "true")
})
