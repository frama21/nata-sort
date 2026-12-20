/// <reference lib="dom" />
import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { chromium, expect, test, type BrowserContext, type CDPSession, type Page } from "@playwright/test"

import { probe } from "./page-probe"
import { pssMB } from "./proc"

// Viewer benchmark: how fast the viewer shows photos while stepping, jumping and zooming, and what it costs in memory.
// It drives a real Chrome (headless) against a built copy of the app (BENCH_URL), with data written to the browser's
// private file system (OPFS), and writes one JSON per run to BENCH_OUT. Run the same scenarios on two builds and compare.
//   BENCH_URL      the app, e.g. http://localhost:4300
//   BENCH_LABEL    baseline | after (names the output file)
//   BENCH_CPU      CPU throttle, 1 (default) or 4
//   BENCH_ONLY     comma list of scenario ids to run (default all)
//   BENCH_RAW_DIR  folder with the real CR2 files (default ../Bookparty)
const URL = process.env.BENCH_URL ?? "http://localhost:4300"
const LABEL = process.env.BENCH_LABEL ?? "run"
const CPU = Number(process.env.BENCH_CPU ?? 1)
const OUT = process.env.BENCH_OUT ?? "/tmp/nata-bench"
const ONLY = (process.env.BENCH_ONLY ?? "").split(",").filter(Boolean)
const RAW_DIR = process.env.BENCH_RAW_DIR ?? join(process.cwd(), "..", "Bookparty")
const PROFILE = `/tmp/nata-bench-profile-${LABEL}-${process.pid}`
const CHROME = process.env.CHROME_PATH ?? "/opt/google/chrome/chrome"
// BENCH_NO_THUMBS=1 hides createImageBitmap from the page, so the app cannot make small thumbnails (an attribution test).
const NO_THUMBS = process.env.BENCH_NO_THUMBS === "1"
// BENCH_DEVICE=adb drives Chrome on an Android phone instead: `adb forward tcp:9222 localabstract:chrome_devtools_remote`
// first, `adb reverse` the app's port, keep the screen on. The data sets are smaller there, and memory is the whole
// `com.android.chrome` PSS from `dumpsys meminfo`.
const PHONE = process.env.BENCH_DEVICE === "adb"
const CDP_URL = process.env.BENCH_CDP ?? "http://localhost:9222"
const ADB_SERIAL = process.env.BENCH_ADB ?? "100.125.249.37:5555"
const SZ = PHONE
  ? {
      big: 70,
      mid: 250,
      raw: 22,
      fwd: 30,
      back: 30,
      backFrom: 50,
      paced: 20,
      pacedFrom: 40,
      rawFwd: 20,
      rawBack: 15,
      rawFrom: 20,
      jump: [10, 15, 60],
      rawJump: [5, 10, 20],
      steps: 200,
      pages: 8
    }
  : {
      big: 130,
      mid: 600,
      raw: 45,
      fwd: 40,
      back: 40,
      backFrom: 60,
      paced: 30,
      pacedFrom: 50,
      rawFwd: 30,
      rawBack: 30,
      rawFrom: 40,
      jump: [10, 15, 120],
      rawJump: [10, 15, 40],
      steps: 500,
      pages: 12
    }

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const cpu = async (cdp: CDPSession, rate: number) => {
  if (!PHONE) await cdp.send("Emulation.setCPUThrottlingRate", { rate })
}
const pad = (n: number) => String(n).padStart(4, "0")
const sorted = (a: number[]) => [...a].sort((x, y) => x - y)
const pct = (a: number[], p: number) =>
  a.length === 0 ? null : sorted(a)[Math.min(a.length - 1, Math.floor((p / 100) * a.length))]
const round = (n: number | null, d = 1) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d)
const stats = (a: number[]) => ({
  n: a.length,
  median: round(pct(a, 50)),
  p95: round(pct(a, 95)),
  max: round(a.length ? Math.max(...a) : null),
  total: round(a.reduce((x, y) => x + y, 0))
})

const phonePss = () => {
  try {
    const out = execFileSync("adb", ["-s", ADB_SERIAL, "shell", "dumpsys", "meminfo", "com.android.chrome"], {
      encoding: "utf8"
    })
    const m = /TOTAL PSS:\s+(\d+)/.exec(out)
    return m ? Number(m[1]) / 1024 : 0
  } catch {
    return 0
  }
}
const pss = () => (PHONE ? phonePss() : pssMB(PROFILE))

interface Sample {
  t: number
  step: number
  pss: number
  heap: number
  urls: number
}

const startSampler = (page: Page, cdp: CDPSession, stepOf: () => number) => {
  const samples: Sample[] = []
  let live = true
  const loop = (async () => {
    while (live) {
      const [heap, urls] = await Promise.all([
        cdp.send("Runtime.getHeapUsage").then(h => h.usedSize / 1048576),
        page.evaluate(() => (window as unknown as { __bench: { active: Set<string> } }).__bench.active.size)
      ])
      samples.push({ t: Date.now(), step: stepOf(), pss: pss(), heap, urls })
      await sleep(250)
    }
  })()
  return async () => {
    live = false
    await loop
    return samples
  }
}

// ---- data ----
// On the phone the data stays between runs (the origin's file system persists), so a folder that already has its files
// is kept: seeding is the slow part there.
const seeded = (page: Page, folder: string, count: number) =>
  !PHONE
    ? Promise.resolve(false)
    : page.evaluate(
        async ([folder, count]) => {
          try {
            const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
            let n = 0
            for await (const _ of dir.keys()) n++
            return n >= count
          } catch {
            return false
          }
        },
        [folder, count] as const
      )

const seedJpeg = async (page: Page, folder: string, count: number, w: number, h: number) => {
  if (await seeded(page, folder, count)) return
  await seedJpegNow(page, folder, count, w, h)
}

const seedJpegNow = (page: Page, folder: string, count: number, w: number, h: number) =>
  page.evaluate(
    async ([folder, count, w, h]) => {
      const root = await navigator.storage.getDirectory()
      await root.removeEntry(folder, { recursive: true }).catch(() => {})
      const dir = await root.getDirectoryHandle(folder, { create: true })
      const frames: Blob[] = []
      for (let k = 0; k < 8; k++) {
        const c = new OffscreenCanvas(w, h)
        const g = c.getContext("2d")!
        const grad = g.createLinearGradient(0, 0, w, h)
        grad.addColorStop(0, `hsl(${k * 45},60%,40%)`)
        grad.addColorStop(1, `hsl(${k * 45 + 120},60%,70%)`)
        g.fillStyle = grad
        g.fillRect(0, 0, w, h)
        for (let i = 0; i < 1500; i++) {
          g.fillStyle = `hsla(${Math.random() * 360},70%,50%,0.35)`
          g.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 200, 20 + Math.random() * 200)
        }
        frames.push(await c.convertToBlob({ type: "image/jpeg", quality: 0.85 }))
      }
      for (let i = 1; i <= count; i++) {
        const f = await dir.getFileHandle(`photo_${String(i).padStart(4, "0")}.jpg`, { create: true })
        const wr = await f.createWritable()
        await wr.write(frames[i % frames.length])
        await wr.close()
      }
    },
    [folder, count, w, h] as const
  )

const seedRaw = async (page: Page, folder: string, count: number) => {
  const names = readdirSync(RAW_DIR)
    .filter(n => n.toLowerCase().endsWith(".cr2"))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .slice(0, count)
  if (await seeded(page, folder, count)) return names
  await page.route("**/__bench/raw/*", route => {
    const name = decodeURIComponent(new globalThis.URL(route.request().url()).pathname.split("/").pop()!)
    return route.fulfill({
      body: readFileSync(join(RAW_DIR, name)),
      contentType: "application/octet-stream"
    })
  })
  await page.evaluate(
    async ([folder, names]) => {
      const root = await navigator.storage.getDirectory()
      await root.removeEntry(folder, { recursive: true }).catch(() => {})
      const dir = await root.getDirectoryHandle(folder, { create: true })
      for (const n of names) {
        const res = await fetch(`/__bench/raw/${encodeURIComponent(n)}`)
        const f = await dir.getFileHandle(n, { create: true })
        const wr = await f.createWritable()
        await wr.write(await res.blob())
        await wr.close()
      }
    },
    [folder, names] as const
  )
  return names
}

const datasets: Record<string, { folder: string; names: string[] }> = {}

// ---- driving the app ----
const openProject = async (page: Page, cdp: CDPSession, folder: string) => {
  await page.goto(URL)
  await page.evaluate(f => {
    ;(
      window as unknown as {
        showDirectoryPicker: () => Promise<FileSystemDirectoryHandle>
      }
    ).showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(f)
  }, folder)
  await cpu(cdp, 1)
  await page.getByRole("button", { name: "Open folder" }).click()
  await page.waitForFunction(
    () => (window as unknown as { __bench: { shown: unknown[] } }).__bench.shown.length > 0,
    null,
    {
      timeout: 120_000
    }
  )
  await sleep(1500)
  await cpu(cdp, CPU)
}

const resetProbe = (page: Page) =>
  page.evaluate(() => {
    const b = (
      window as unknown as {
        __bench: Record<string, unknown[]> & {
          sampling: boolean
          peakActive: number
          active: Set<string>
        }
      }
    ).__bench
    for (const k of ["decodes", "bitmaps", "workerCalls", "writes", "longtasks", "keys", "frames", "shown"])
      b[k].length = 0
    b.peakActive = b.active.size
    b.sampling = true
  })

interface Snap {
  decodes: { url: string; ms: number }[]
  bitmaps: { bytes: number; ms: number }[]
  workerCalls: { ms: number }[]
  writes: { ms: number }[]
  longtasks: { ms: number }[]
  shown: { name: string; url: string; t: number }[]
  keys: { key: string; t: number }[]
  frames: number[]
  urlsCreated: number
  urlsRevoked: number
  peakActive: number
  active: number
}

const snapshot = (page: Page): Promise<Snap> =>
  page.evaluate(() => {
    const b = (window as unknown as { __bench: Snap & { active: Set<string> } }).__bench
    return { ...b, active: b.active.size } as Snap
  })

// time to show: for each input (key or pointer) the first time its expected photo is shown after it
const timings = (snap: Snap, inputs: { t: number; expect: string }[]) => {
  const tts: number[] = []
  let skipped = 0
  for (const inp of inputs) {
    const hit = snap.shown.find(s => s.name === inp.expect && s.t >= inp.t)
    if (hit) tts.push(hit.t - inp.t)
    else skipped++
  }
  // `list`: every step's time in order, to see which steps are slow, not only the median.
  return {
    tts: { ...stats(tts), list: tts.map(t => Math.round(t)) },
    skipped,
    steps: inputs.length
  }
}

const summarize = (snap: Snap, samples: Sample[], inputs: { t: number; expect: string }[]) => {
  const shownUrls = new Set(snap.shown.map(s => s.url))
  const wasted = snap.decodes.filter(d => !shownUrls.has(d.url))
  const frames = snap.frames.filter(f => f > 0)
  const mem = (pick: (s: Sample) => number) => ({
    peak: round(Math.max(...samples.map(pick))),
    avg: round(samples.reduce((a, s) => a + pick(s), 0) / Math.max(1, samples.length)),
    end: round(pick(samples[samples.length - 1]))
  })
  return {
    ...timings(snap, inputs),
    shownCount: new Set(snap.shown.map(s => s.name)).size,
    imageDecode: stats(snap.decodes.map(d => d.ms)),
    wastedDecodes: {
      n: wasted.length,
      ms: round(wasted.reduce((a, d) => a + d.ms, 0))
    },
    bitmapDecode: stats(snap.bitmaps.map(d => d.ms)),
    workerRoundTrip: stats(snap.workerCalls.map(d => d.ms)),
    writes: stats(snap.writes.map(d => d.ms)),
    longTasks: {
      n: snap.longtasks.length,
      totalMs: round(snap.longtasks.reduce((a, l) => a + l.ms, 0))
    },
    frames: {
      n: frames.length,
      p95: round(pct(frames, 95)),
      max: round(Math.max(0, ...frames)),
      over50ms: frames.filter(f => f > 50).length
    },
    urls: {
      created: snap.urlsCreated,
      revoked: snap.urlsRevoked,
      peakActive: snap.peakActive,
      endActive: snap.active
    },
    pssMB: mem(s => s.pss),
    heapMB: mem(s => s.heap),
    samples: samples.length
  }
}

const settle = async (page: Page, last: string, ms = 20_000) => {
  const t = Date.now()
  while (Date.now() - t < ms) {
    if ((await snapshot(page)).shown.some(s => s.name === last)) break
    await sleep(100)
  }
  await sleep(1500)
}

// presses `key` n times, every `every` ms, and returns what each press should show
const stepKeys = async (
  page: Page,
  key: string,
  n: number,
  every: number,
  start: number,
  dir: 1 | -1,
  names: string[],
  count: () => void
) => {
  const expectAt: string[] = []
  for (let i = 1; i <= n; i++) {
    expectAt.push(names[start + dir * i])
    await page.keyboard.press(key)
    count()
    await sleep(every)
  }
  return expectAt
}

const inputsFrom = (snap: Snap, kind: "key" | "pointer", expects: string[]) =>
  snap.keys
    .filter(k => (kind === "key" ? k.key !== "pointer" : k.key === "pointer"))
    .map((k, i) => ({ t: k.t, expect: expects[i] }))
    .filter(x => x.expect !== undefined)

// A browser to drive: the desktop Chrome with its own profile, or the phone's Chrome over CDP (a new tab, left open).
const openBrowser = async (extra: { viewport?: { width: number; height: number } } = {}) => {
  if (PHONE) {
    const browser = await chromium.connectOverCDP(CDP_URL)
    const ctx = browser.contexts()[0]
    return {
      ctx,
      page: await ctx.newPage(),
      close: async () => void (await browser.close())
    }
  }
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    executablePath: CHROME,
    headless: true,
    ...extra,
    serviceWorkers: "block",
    args: ["--enable-precise-memory-info", "--js-flags=--expose-gc", "--disable-features=Translate"]
  })
  return {
    ctx,
    page: ctx.pages()[0] ?? (await ctx.newPage()),
    close: async () => ctx.close()
  }
}

const results: Record<string, unknown> = {}

// The phone keeps the origin between runs, and the app's service worker would go on serving the first build it saw:
// remove it and its caches so every run loads the build being served now.
const dropServiceWorker = async (page: Page) => {
  await page.goto(URL)
  await page.evaluate(async () => {
    for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister()
    for (const key of await caches.keys()) await caches.delete(key)
  })
}

const scenario = (id: string, run: (page: Page, cdp: CDPSession, ctx: BrowserContext) => Promise<unknown>) =>
  test(id, async () => {
    test.skip(ONLY.length > 0 && !ONLY.includes(id))
    const { ctx, page, close } = await openBrowser({
      viewport: { width: 1280, height: 800 }
    })
    try {
      await ctx.addInitScript(probe)
      if (PHONE) await dropServiceWorker(page)
      if (NO_THUMBS)
        await ctx.addInitScript(
          () => ((window as unknown as { createImageBitmap?: unknown }).createImageBitmap = undefined)
        )
      const cdp = await ctx.newCDPSession(page)
      await cdp.send("Runtime.enable")
      results[id] = await run(page, cdp, ctx)
    } finally {
      if (PHONE) await page.close()
      await close()
      mkdirSync(OUT, { recursive: true })
      const file = join(OUT, `${LABEL}-cpu${CPU}.json`)
      // A later run of other scenarios under the same label adds to the file instead of replacing it.
      let before: Record<string, unknown> = {}
      try {
        before = (
          JSON.parse(readFileSync(file, "utf8")) as {
            results: Record<string, unknown>
          }
        ).results
      } catch {
        // no earlier file
      }
      writeFileSync(
        file,
        JSON.stringify(
          {
            label: LABEL,
            cpu: CPU,
            url: URL,
            results: { ...before, ...results }
          },
          null,
          2
        )
      )
    }
  })

test.describe.configure({ mode: "serial" })

test.beforeAll(async () => {
  test.setTimeout(30 * 60_000)
  rmSync(PROFILE, { recursive: true, force: true })
  const { page, close } = await openBrowser()
  await page.goto(URL)
  const need = (id: string) => ONLY.length === 0 || ONLY.some(o => o.startsWith(id))
  const named = (n: number) => Array.from({ length: n }, (_, i) => `photo_${pad(i + 1)}.jpg`)
  if (need("jpeg24")) {
    await seedJpeg(page, "b-jpeg24", SZ.big, 6000, 4000)
    datasets.jpeg24 = { folder: "b-jpeg24", names: named(SZ.big) }
  }
  if (need("jpeg6")) {
    await seedJpeg(page, "b-jpeg6", SZ.mid, 3000, 2000)
    datasets.jpeg6 = { folder: "b-jpeg6", names: named(SZ.mid) }
  }
  if (need("raw"))
    datasets.raw = {
      folder: "b-raw",
      names: await seedRaw(page, "b-raw", SZ.raw)
    }
  if (PHONE) await page.close()
  await close()
})

test.afterAll(() => rmSync(PROFILE, { recursive: true, force: true }))

const forward = (ds: string, n: number, every: number) => async (page: Page, cdp: CDPSession) => {
  const { folder, names } = datasets[ds]
  await openProject(page, cdp, folder)
  await resetProbe(page)
  let step = 0
  const stop = startSampler(page, cdp, () => step)
  const exp = await stepKeys(page, "ArrowRight", n, every, 0, 1, names, () => step++)
  await settle(page, exp[exp.length - 1])
  const snap = await snapshot(page)
  return summarize(snap, await stop(), inputsFrom(snap, "key", exp))
}

// BENCH_PROFILE=1 writes a CPU profile of the stepping to OUT (open it in devtools, or sum the self times by function).
// BENCH_TRACE=1 records a browser trace of the stepping the same way (sum the main-thread tasks by name).
const traceFile = (id: string) => join(OUT, `${LABEL}-${id}.trace.json`)
const traceStart = async (page: Page, ctx: BrowserContext) => {
  if (process.env.BENCH_TRACE !== "1") return
  await ctx.browser()?.startTracing(page, {
    path: traceFile("trace"),
    categories: [
      "-*",
      "devtools.timeline",
      "v8.execute",
      "blink.user_timing",
      "disabled-by-default-devtools.timeline"
    ]
  })
}
const traceStop = async (ctx: BrowserContext) => {
  if (process.env.BENCH_TRACE === "1") await ctx.browser()?.stopTracing()
}

const profileStart = async (cdp: CDPSession) => {
  if (process.env.BENCH_PROFILE !== "1") return
  await cdp.send("Profiler.enable")
  await cdp.send("Profiler.setSamplingInterval", { interval: 1000 })
  await cdp.send("Profiler.start")
}
const profileStop = async (cdp: CDPSession, id: string) => {
  if (process.env.BENCH_PROFILE !== "1") return
  const { profile } = await cdp.send("Profiler.stop")
  mkdirSync(OUT, { recursive: true })
  writeFileSync(join(OUT, `${LABEL}-${id}.cpuprofile`), JSON.stringify(profile))
}

const backward =
  (ds: string, n: number, every: number, from: number) =>
  async (page: Page, cdp: CDPSession, ctx: BrowserContext) => {
    const { folder, names } = datasets[ds]
    await openProject(page, cdp, folder)
    await cpu(cdp, 1)
    for (let i = 0; i < from; i++) {
      await page.keyboard.press("ArrowRight")
      await sleep(40)
    }
    await settle(page, names[from], 30_000)
    await cpu(cdp, CPU)
    await resetProbe(page)
    let step = 0
    const stop = startSampler(page, cdp, () => step)
    await profileStart(cdp)
    await traceStart(page, ctx)
    const exp = await stepKeys(page, "ArrowLeft", n, every, from, -1, names, () => step++)
    await settle(page, exp[exp.length - 1])
    await profileStop(cdp, `${ds}-backward`)
    await traceStop(ctx)
    const snap = await snapshot(page)
    return summarize(snap, await stop(), inputsFrom(snap, "key", exp))
  }

const stripJump = async (page: Page, n: number, name: string) => {
  await page.evaluate(n => {
    let el: HTMLElement | null = document.querySelector('ul[role="listbox"][aria-orientation="horizontal"]')
    while (el && !(el.scrollWidth > el.clientWidth + 10 && getComputedStyle(el).overflowX !== "visible"))
      el = el.parentElement
    if (el) {
      const items = document.querySelectorAll('ul[role="listbox"] > li')
      const stride =
        items.length > 1 ? items[1].getBoundingClientRect().left - items[0].getBoundingClientRect().left : 152
      el.scrollLeft = Math.max(0, (n - 1) * stride - el.clientWidth / 2)
    }
  }, n)
  await sleep(400)
  if (process.env.BENCH_DEBUG) {
    console.log(
      await page.evaluate(() => {
        const ul = document.querySelector('ul[role="listbox"]')
        const btns = [...document.querySelectorAll('ul[role="listbox"] button')].map(b =>
          b.getAttribute("aria-label")
        )
        let el: HTMLElement | null = ul as HTMLElement
        const chain: string[] = []
        while (el) {
          chain.push(
            `${el.tagName}:${el.scrollWidth}/${el.clientWidth}:${getComputedStyle(el).overflowX}:${el.scrollLeft}`
          )
          el = el.parentElement
        }
        return JSON.stringify({
          total: btns.length,
          has: btns.includes("photo_0010.jpg"),
          last: btns.slice(-3),
          chain: chain.slice(0, 3)
        })
      })
    )
  }
  await page.locator(`ul[role="listbox"] button[aria-label="${name}"]`).first().click()
}

const jump = (ds: string, targets: number[]) => async (page: Page, cdp: CDPSession) => {
  const { folder, names } = datasets[ds]
  await openProject(page, cdp, folder)
  const per: Record<string, unknown> = {}
  const stop = startSampler(page, cdp, () => 0)
  await resetProbe(page)
  const exp: string[] = []
  for (const n of targets) {
    exp.push(names[n - 1])
    await stripJump(page, n, names[n - 1])
    await settle(page, names[n - 1], 15_000)
  }
  const snap = await snapshot(page)
  Object.assign(per, summarize(snap, await stop(), inputsFrom(snap, "pointer", exp)))
  per.targets = targets
  return per
}

const zoom = async (page: Page, cdp: CDPSession) => {
  const { folder } = datasets.jpeg24
  await openProject(page, cdp, folder)
  await resetProbe(page)
  const stop = startSampler(page, cdp, () => 0)
  await page.mouse.move(640, 330)
  const t0 = await page.evaluate(() => performance.now())
  for (let i = 0; i < 12; i++) {
    await page.mouse.wheel(0, -300)
    await sleep(60)
  }
  await sleep(1500)
  await page.mouse.down()
  for (let i = 0; i < 40; i++) {
    await page.mouse.move(640 - i * 8, 330 - i * 3)
    await sleep(16)
  }
  await page.mouse.up()
  await sleep(1500)
  const snap = await snapshot(page)
  const out = summarize(snap, await stop(), [])
  return {
    ...out,
    zoomSettleMsFromFirstWheel: round(
      snap.frames.length ? await page.evaluate(t => performance.now() - t, t0) : null
    )
  }
}

const grid = async (page: Page, cdp: CDPSession) => {
  const { folder } = datasets.jpeg24
  await openProject(page, cdp, folder)
  await resetProbe(page)
  const stop = startSampler(page, cdp, () => 0)
  // The Single/Grid switch is a radio in the top bar on a wide screen and a button of the bottom bar on a phone.
  const toGrid = PHONE
    ? page.locator('nav[aria-label="Actions"]').getByRole("button", { name: "Grid", exact: true })
    : page.getByRole("radio", { name: "Grid" })
  await toGrid.click()
  await sleep(2500)
  const loaded: number[] = []
  const t0 = Date.now()
  for (let i = 0; i < SZ.pages; i++) {
    await page.evaluate(i => {
      const first = document.querySelector('button[aria-label^="photo_"]')
      let el: HTMLElement | null = first as HTMLElement | null
      while (el && !(el.scrollHeight > el.clientHeight + 10 && getComputedStyle(el).overflowY !== "visible"))
        el = el.parentElement
      if (el) el.scrollTop = (i + 1) * el.clientHeight * 0.9
    }, i)
    await sleep(1200)
    loaded.push(
      await page.evaluate(
        () =>
          [...document.querySelectorAll<HTMLImageElement>("img")].filter(im => im.complete && im.naturalWidth > 0)
            .length
      )
    )
  }
  const snap = await snapshot(page)
  const out = summarize(snap, await stop(), [])
  return { ...out, imagesLoadedPerPage: loaded, totalMs: Date.now() - t0 }
}

const steps500 = async (page: Page, cdp: CDPSession, ctx: BrowserContext) => {
  const { folder, names } = datasets.jpeg6
  await openProject(page, cdp, folder)
  await resetProbe(page)
  let step = 0
  const stop = startSampler(page, cdp, () => step)
  await profileStart(cdp)
  await traceStart(page, ctx)
  const exp: string[] = []
  for (let i = 1; i <= SZ.steps; i++) {
    await page.keyboard.press("Shift+3") // rates the photo (a catalog write) ...
    await page.keyboard.press("ArrowRight") // ... and moves on
    exp.push(names[i])
    step = i
    await sleep(100)
  }
  await settle(page, names[SZ.steps])
  await profileStop(cdp, "jpeg6-steps500")
  await traceStop(ctx)
  const snap = await snapshot(page)
  const samples = await stop()
  const curve = [0, 1, 2, 3, 4, 5]
    .map(k => Math.round((k * SZ.steps) / 5))
    .map(s => {
      const at = samples.filter(x => x.step >= s && x.step < s + SZ.steps / 25)
      const pick = (k: "pss" | "heap" | "urls") => round(at.length ? Math.max(...at.map(x => x[k])) : null)
      return {
        step: s,
        pssMB: pick("pss"),
        heapMB: pick("heap"),
        activeUrls: pick("urls")
      }
    })
  const keys = snap.keys.filter(k => k.key === "ArrowRight")
  return {
    ...summarize(
      snap,
      samples,
      keys.map((k, i) => ({ t: k.t, expect: exp[i] }))
    ),
    curve
  }
}

// JPEG: a fast flick (150 ms a photo). RAW: a realistic sorting pace (700 ms), since a RAW takes about two seconds to open.
scenario("jpeg24-forward", forward("jpeg24", SZ.fwd, 150))
scenario("jpeg24-backward", backward("jpeg24", SZ.back, 150, SZ.backFrom))
scenario("raw-forward", forward("raw", SZ.rawFwd, 700))
scenario("raw-backward", backward("raw", SZ.rawBack, 700, SZ.rawFrom))
// The pace of real sorting: about two photos a second, and the other way.
scenario("jpeg24-paced", forward("jpeg24", SZ.paced, 500))
scenario("jpeg24-paced-back", backward("jpeg24", SZ.paced, 500, SZ.pacedFrom))
scenario("jpeg24-jump", (p, c) => jump("jpeg24", SZ.jump)(p, c))
scenario("raw-jump", (p, c) => jump("raw", SZ.rawJump)(p, c))
if (!PHONE) scenario("jpeg24-zoom", zoom)
scenario("jpeg24-grid", grid)
scenario("jpeg6-steps500", steps500)

test("report", () => {
  expect(Object.keys(results).length).toBeGreaterThan(0)
})
