import { expect, test } from "@playwright/test"

// Same OPFS stand-in for the native folder picker as sorting-flow.spec.ts.
const FOLDER = "e2e-context"
const COUNT = 80

test.beforeEach(async ({ page }) => {
  await page.addInitScript(folder => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle(folder, { create: true })
    // Record which URLs the viewer decodes ahead of time. The warm-up uses detached `new Image()`s; the
    // displayed image also calls decode() (to fade in once it can paint), which is not a warm-up.
    const decoded: string[] = []
    ;(window as unknown as { __decoded: string[] }).__decoded = decoded
    const decode = HTMLImageElement.prototype.decode
    HTMLImageElement.prototype.decode = function () {
      if (!this.isConnected) decoded.push(this.src)
      return decode.call(this)
    }
  }, FOLDER)
  await page.goto("/")
  await page.evaluate(
    async ([folder, count]) => {
      const root = await navigator.storage.getDirectory()
      await root.removeEntry(folder, { recursive: true }).catch(() => {})
      const dir = await root.getDirectoryHandle(folder, { create: true })
      for (let i = 1; i <= count; i++) {
        const canvas = new OffscreenCanvas(64, 48)
        canvas.getContext("2d")!.fillRect(0, 0, 64, 48)
        const file = await dir.getFileHandle(`photo_${String(i).padStart(3, "0")}.png`, { create: true })
        const writable = await file.createWritable()
        await writable.write(await canvas.convertToBlob({ type: "image/png" }))
        await writable.close()
      }
    },
    [FOLDER, COUNT] as const
  )
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("img", { name: "photo_001.png" })).toBeVisible()
})

test("the neighbouring photos are decoded ahead of time", async ({ page }) => {
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __decoded: string[] }).__decoded.length))
    .toBeGreaterThanOrEqual(1)
  const shown = await page.getByRole("img", { name: "photo_001.png" }).getAttribute("src")
  const decoded = await page.evaluate(() => (window as unknown as { __decoded: string[] }).__decoded)
  // Photo 1 has no previous photo, so the only warm-up is photo 2, never the one on screen.
  expect(decoded.every(src => src !== shown)).toBe(true)
})

test("returning to the grid centres it on the current photo", async ({ page }) => {
  await page.getByRole("radio", { name: "Grid" }).click()
  const thumb = page.getByRole("button", { name: "photo_070.png", exact: true })
  // The grid is virtualized: scroll its own viewport until the row is mounted.
  await page
    .locator('[data-slot="scroll-area-viewport"]')
    .first()
    .evaluate(el => el.scrollTo(0, el.scrollHeight))
  await thumb.click() // a click opens the photo
  await expect(page.getByRole("img", { name: "photo_070.png" })).toBeVisible()

  await page.getByRole("radio", { name: "Grid" }).click()
  await expect(thumb).toBeInViewport({ ratio: 1 })
})

test.describe("on a short screen", () => {
  // A short phone screen: the page itself never scrolls, the viewer shrinks to make room.
  test.use({ viewport: { width: 320, height: 480 } })

  test("stepping through photos keeps the page still and the filmstrip on the current photo", async ({ page }) => {
    const main = page.locator("main")
    expect(await main.evaluate(el => el.scrollHeight <= el.clientHeight)).toBe(true)

    await page.getByRole("button", { name: "Next", exact: true }).focus()
    for (let i = 0; i < 15; i++) await page.keyboard.press("ArrowRight")
    await expect(page.getByRole("img", { name: "photo_016.png" })).toBeVisible()

    // The filmstrip scrolls sideways inside itself; it must not scroll the page.
    expect(await main.evaluate(el => el.scrollTop)).toBe(0)
    // The strip glides to the current photo, so wait for it to settle.
    await expect
      .poll(() =>
        page.getByRole("option", { name: "photo_016.png" }).evaluate(el => {
          const strip = el.closest('[data-slot="scroll-area-viewport"]')!.getBoundingClientRect()
          const thumb = el.getBoundingClientRect()
          return thumb.left >= strip.left - 1 && thumb.right <= strip.right + 1
        })
      )
      .toBe(true)
    expect(await main.evaluate(el => el.scrollTop)).toBe(0)
  })
})

test("the hover loupe magnifies the spot under the cursor, also with empty bands beside the photo", async ({
  page
}) => {
  const img = page.getByRole("img", { name: "photo_001.png" })
  const box = await img.evaluate((el: HTMLImageElement) => {
    const r = el.getBoundingClientRect()
    const s = Math.min(r.width / el.naturalWidth, r.height / el.naturalHeight)
    const w = el.naturalWidth * s
    const h = el.naturalHeight * s
    return {
      left: r.left + (r.width - w) / 2,
      top: r.top + (r.height - h) / 2,
      w,
      h,
      bands: r.width - w + r.height - h
    }
  })
  expect(box.bands).toBeGreaterThan(10) // the 4:3 photo is letterboxed in the wide viewer
  await page.mouse.move(box.left + box.w * 0.25, box.top + box.h * 0.3)
  const loupe = page.locator('[aria-hidden="true"][style*="background-image"]')
  await expect(loupe).toBeVisible()
  const shown = await loupe.evaluate(el => {
    const st = getComputedStyle(el)
    const half = el.getBoundingClientRect().width / 2
    const [bw, bh] = st.backgroundSize.split(" ").map(parseFloat)
    const [bx, by] = st.backgroundPosition.split(" ").map(parseFloat)
    return { fx: (half - bx) / bw, fy: (half - by) / bh, ratio: bw / bh }
  })
  expect(shown.fx).toBeCloseTo(0.25, 2)
  expect(shown.fy).toBeCloseTo(0.3, 2)
  expect(shown.ratio).toBeCloseTo(box.w / box.h, 2) // not stretched
  // Over an empty band there is nothing to magnify.
  await page.mouse.move(box.left - 4, box.top + box.h / 2)
  await expect(loupe).toBeHidden()
})

test("on a phone the photo fills the space down to the filmstrip, with the marks laid over its lower edge, at any height", async ({
  page
}) => {
  for (const height of [600, 1000]) {
    await page.setViewportSize({ width: 390, height })
    // Polled: the layout settles after the resize.
    await expect
      .poll(() =>
        page.evaluate(() => {
          // The photo's area: the box the marks are laid over (the photo itself is centred inside it).
          const area = document
            .querySelector('[data-slot="viewer-overlay"]')!
            .parentElement!.getBoundingClientRect()
          const head = document.querySelector('main span[title="photo_001.png"]')!.getBoundingClientRect()
          const marks = document.querySelector('[role="toolbar"][aria-label="Catalog"]')!.getBoundingClientRect()
          const strip = document.querySelector('ul[role="listbox"]')!.getBoundingClientRect()
          const overPhoto = marks.top >= area.top && marks.bottom <= area.bottom + 1
          // The area starts under the header and ends at the strip (a few px of column gap at most).
          const filled = area.top - head.bottom <= 24 && strip.top - area.bottom <= 24
          return overPhoto && filled
        })
      )
      .toBe(true)
  }
})

test("icon-only controls name themselves in a tooltip, with their shortcut", async ({ page }) => {
  await page.getByRole("radio", { name: "3 stars" }).hover()
  await expect(page.locator('[data-slot="tooltip"]')).toHaveText("3 starsShift 3")
  await page.getByRole("region", { name: "Catalog" }).getByRole("radio", { name: "Red" }).hover()
  await expect(page.locator('[data-slot="tooltip"]')).toHaveText("RedShift 6")
  await page.getByRole("button", { name: "Settings" }).hover()
  await expect(page.locator('[data-slot="tooltip"]')).toHaveText(/^Settings(Ctrl|⌘) ,$/)
})
