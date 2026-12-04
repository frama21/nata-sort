import { expect, test } from "@playwright/test"

// WebKit has no File System Access API: NATA must say so and keep the rest (Settings, Help, About) working.
test("on WebKit (iPhone) NATA says the browser is not supported, without errors", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", e => errors.push(e.message))
  await page.goto("/")
  await expect(page.getByRole("heading", { name: "Open a folder to start" })).toBeVisible()

  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByText("Your browser does not support the File System Access API")).toBeVisible()

  await page.getByRole("button", { name: "Shortcuts and help" }).click()
  await expect(page.getByRole("menuitem", { name: /Suite workflow/ })).toBeVisible()
  await page.getByRole("menuitem", { name: "About NATA" }).click()
  const settings = page.getByRole("dialog", { name: "Settings" })
  await expect(settings.getByRole("tab", { name: "About" })).toHaveAttribute("aria-selected", "true")
  await expect(settings.getByRole("heading", { name: "Privacy" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(settings).toBeHidden()

  await page.getByRole("button", { name: "Settings" }).click()
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible()
  expect(errors).toEqual([])
})
