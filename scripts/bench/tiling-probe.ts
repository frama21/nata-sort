/// <reference lib="dom" />
import { rmSync } from "node:fs"
import { chromium, test } from "@playwright/test"

import { pssMB } from "./proc"

// Would drawing only the visible part of a 24 MP photo (a tile) while zoomed save memory or time over showing the
// whole image? It measures, in a real Chrome: decoding the whole photo, and cropping a 1280 x 800 region from it
// with createImageBitmap(file, x, y, w, h), 20 times at different places (as a pan would).
//   BENCH_URL=http://localhost:4300 bunx playwright test -c scripts/bench/bench.config.ts tiling-probe
const APP_URL = process.env.BENCH_URL ?? "http://localhost:4300"
const PROFILE = `/tmp/nata-tiling-profile-${process.pid}`
const CHROME = process.env.CHROME_PATH ?? "/opt/google/chrome/chrome"

test("tiling probe", async () => {
  test.skip(process.env.BENCH_DEVICE === "adb", "desktop only")
  test.setTimeout(300_000)
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    executablePath: CHROME,
    headless: true,
    serviceWorkers: "block"
  })
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage())
    await page.goto(APP_URL)
    const pss = () => pssMB(PROFILE)
    const step = async <T>(label: string, run: () => Promise<T>) => {
      const before = pss()
      const out = await run()
      const after = pss()
      console.log(
        `TILING ${label} ${JSON.stringify(out)} pss_before=${before.toFixed(0)} pss_after=${after.toFixed(0)} delta=${(after - before).toFixed(0)}MB`
      )
    }
    await page.evaluate(async () => {
      const c = new OffscreenCanvas(6000, 4000)
      const g = c.getContext("2d")!
      g.fillStyle = "#468"
      g.fillRect(0, 0, 6000, 4000)
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = `hsla(${Math.random() * 360},70%,50%,0.35)`
        g.fillRect(Math.random() * 6000, Math.random() * 4000, 20 + Math.random() * 200, 20 + Math.random() * 200)
      }
      ;(window as unknown as { __file: Blob }).__file = await c.convertToBlob({
        type: "image/jpeg",
        quality: 0.85
      })
    })
    await step("idle", async () => ({}))
    await step("img-decode-whole", () =>
      page.evaluate(async () => {
        const f = (window as unknown as { __file: Blob; __img: HTMLImageElement }).__file
        const img = new Image()
        img.src = URL.createObjectURL(f)
        const t = performance.now()
        await img.decode()
        ;(window as unknown as { __img: HTMLImageElement }).__img = img
        return { ms: Math.round(performance.now() - t), bytes: f.size }
      })
    )
    await step("bitmap-whole", () =>
      page.evaluate(async () => {
        const f = (window as unknown as { __file: Blob }).__file
        const t = performance.now()
        const b = await createImageBitmap(f)
        ;(window as unknown as { __bmp: ImageBitmap }).__bmp = b
        return { ms: Math.round(performance.now() - t), w: b.width, h: b.height }
      })
    )
    await page.evaluate(() => {
      ;(window as unknown as { __bmp: ImageBitmap }).__bmp.close()
    })
    await step("bitmap-crop-20x", () =>
      page.evaluate(async () => {
        const f = (window as unknown as { __file: Blob }).__file
        const times: number[] = []
        for (let i = 0; i < 20; i++) {
          const t = performance.now()
          const b = await createImageBitmap(f, (i * 200) % 4700, (i * 120) % 3200, 1280, 800)
          times.push(performance.now() - t)
          b.close()
        }
        times.sort((a, b) => a - b)
        return { medianMs: Math.round(times[10]), maxMs: Math.round(times[19]) }
      })
    )
  } finally {
    await ctx.close()
    rmSync(PROFILE, { recursive: true, force: true })
  }
})
