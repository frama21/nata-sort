import { expect, test, type Page } from "@playwright/test"

/** Loads "/" once the service worker is active, then reloads so this page is under its control. */
const installedPage = async (page: Page) => {
  await page.goto("/")
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
}

test("the manifest is linked and every icon and screenshot it lists is served", async ({ page, request }) => {
  await page.goto("/")
  const href = await page.locator('link[rel="manifest"]').getAttribute("href")
  const res = await request.get(href!)
  expect(res.headers()["content-type"]).toContain("manifest+json")
  const manifest = await res.json()

  expect(manifest).toMatchObject({
    id: "/",
    scope: "/",
    start_url: "/",
    display: "standalone",
    short_name: "NATA",
    launch_handler: { client_mode: "navigate-existing" }
  })
  const files: { src: string; type: string }[] = [...manifest.icons, ...manifest.screenshots]
  expect(files.length).toBeGreaterThanOrEqual(5)
  for (const { src, type } of files) {
    const file = await request.get(src)
    expect(file.ok(), src).toBe(true)
    // Each file is served as the type the manifest declares for it (icons are PNG, screenshots WebP).
    expect(file.headers()["content-type"], src).toContain(type)
  }
  expect(manifest.icons.map((i: { purpose: string }) => i.purpose)).toContain("maskable")
})

test("a new page shows no update banner and nothing registers twice", async ({ page }) => {
  await page.goto("/")
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  expect(await page.evaluate(() => navigator.serviceWorker.getRegistrations().then(r => r.length))).toBe(1)
  await expect(page.getByRole("button", { name: "Reload" })).toHaveCount(0)
})

test("once installed, the app opens offline at / and at a nested address", async ({ page, context }) => {
  await installedPage(page)
  await context.setOffline(true)
  await page.goto("/")
  await expect(page.getByRole("button", { name: "Open folder" })).toBeVisible()
  // The worker answers a nested address with the app shell, which shows its own not-found page.
  await page.goto("/some/nested/route")
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible()
})

test("Settings keeps an Install button until NATA is installed: a hint without the browser's offer, its prompt with it", async ({
  page
}) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Settings" }).click()
  await page.getByRole("tab", { name: "About" }).click()
  const install = page.getByRole("button", { name: "Install NATA" })
  await expect(install).toBeVisible()

  // The browser has made no install offer: the button says where its own install option is.
  await install.click()
  await expect(page.getByText("Use your browser's install option")).toBeVisible()

  // Chromium's install event: the page keeps it, and the button now opens the browser's prompt.
  await page.evaluate(() => {
    const w = window as unknown as { prompted: number }
    w.prompted = 0
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: () => {
        w.prompted++
        return Promise.resolve()
      },
      userChoice: Promise.resolve({ outcome: "dismissed" })
    })
    window.dispatchEvent(event)
  })
  await install.click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { prompted: number }).prompted)).toBe(1)

  // Once the app is installed the button is gone.
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")))
  await expect(install).toHaveCount(0)
})
