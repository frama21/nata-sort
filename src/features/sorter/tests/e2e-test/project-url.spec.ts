import { existsSync } from "node:fs"
import { expect, test } from "@playwright/test"

// A refresh reads the project's directory handle back from IndexedDB, which crashes Playwright's bundled
// Chromium for OPFS handles (see recent-projects.spec.ts), so this spec runs in the system Google Chrome.
const CHROME = process.env.CHROME_PATH ?? "/opt/google/chrome/chrome"
test.skip(!existsSync(CHROME), `needs Google Chrome at ${CHROME} (set CHROME_PATH)`)
test.use({ launchOptions: { executablePath: CHROME } })

const FOLDER = "e2e-project-url"
const PROJECT_URL = /\/project\/[0-9a-f-]{36}$/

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
      const canvas = new OffscreenCanvas(64, 48)
      canvas.getContext("2d")!.fillRect(0, 0, 64, 48)
      const file = await dir.getFileHandle(`photo_${i}.png`, { create: true })
      const writable = await file.createWritable()
      await writable.write(await canvas.convertToBlob({ type: "image/png" }))
      await writable.close()
    }
  }, FOLDER)
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("img", { name: "photo_1.png" })).toBeVisible()
})

test("an open project has its own URL, and a refresh stays in it", async ({ page }) => {
  await expect(page).toHaveURL(PROJECT_URL)
  const url = page.url()

  await page.reload()
  await expect(page.getByRole("img", { name: "photo_1.png" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Close project" })).toBeVisible()
  expect(page.url()).toBe(url)

  await page.getByRole("button", { name: "Close project" }).click()
  await expect(page.getByRole("button", { name: "Open folder" })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
})

test("Back asks before leaving the project; Forward reopens it", async ({ page }) => {
  await expect(page).toHaveURL(PROJECT_URL)
  await page.goBack()
  const leave = page.getByRole("dialog", { name: "Leave this page?" })
  await leave.getByRole("button", { name: "Stay" }).click()
  await expect(page).toHaveURL(PROJECT_URL)
  await expect(page.getByRole("button", { name: "Close project" })).toBeVisible()

  await page.goBack()
  await leave.getByRole("button", { name: "Leave" }).click()
  await expect(page.getByRole("button", { name: "Open folder" })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)

  await page.goForward()
  await expect(page.getByRole("img", { name: "photo_1.png" })).toBeVisible()
  await expect(page).toHaveURL(PROJECT_URL)
})

test("after a refresh without folder access, the project resumes from a click", async ({ page }) => {
  await expect(page).toHaveURL(PROJECT_URL)
  await page.addInitScript(() => {
    FileSystemHandle.prototype.queryPermission = async () => "prompt"
    FileSystemHandle.prototype.requestPermission = async () => "granted"
  })
  await page.reload()
  await page.getByRole("button", { name: "Allow access and resume" }).click()
  await expect(page.getByRole("img", { name: "photo_1.png" })).toBeVisible()
  await expect(page).toHaveURL(PROJECT_URL)
})

test("an unknown project URL goes back to the start screen", async ({ page }) => {
  await page.getByRole("button", { name: "Close project" }).click()
  await page.goto("/project/00000000-0000-4000-8000-000000000000")
  await expect(page.getByRole("button", { name: "Open folder" })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
})

test("a bare /project goes to the start screen", async ({ page }) => {
  await page.getByRole("button", { name: "Close project" }).click()
  await page.goto("/project")
  await expect(page.getByRole("button", { name: "Open folder" })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
})
