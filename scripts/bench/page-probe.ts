/// <reference lib="dom" />
// Injected into the page before the app starts (`addInitScript`). It only observes: wraps a few browser APIs to time them
// and to count object URLs, and polls which photo the viewer shows. Nothing here changes what the app does.
export const probe = () => {
  type Rec = Record<string, unknown>
  const w = window as unknown as { __bench: Rec }
  const b = {
    decodes: [] as { url: string; ms: number; t: number }[],
    bitmaps: [] as { bytes: number; ms: number; t: number }[],
    workerCalls: [] as { script: string; ms: number; t: number }[],
    writes: [] as { ms: number; t: number }[],
    longtasks: [] as { ms: number; t: number }[],
    shown: [] as { name: string; url: string; t: number }[],
    keys: [] as { key: string; t: number }[],
    frames: [] as number[],
    urlsCreated: 0,
    urlsRevoked: 0,
    active: new Set<string>(),
    peakActive: 0,
    sampling: false
  }
  w.__bench = b as unknown as Rec

  const create = URL.createObjectURL.bind(URL)
  URL.createObjectURL = (obj: Blob | MediaSource) => {
    const url = create(obj)
    b.urlsCreated++
    b.active.add(url)
    b.peakActive = Math.max(b.peakActive, b.active.size)
    return url
  }
  const revoke = URL.revokeObjectURL.bind(URL)
  URL.revokeObjectURL = (url: string) => {
    if (b.active.delete(url)) b.urlsRevoked++
    revoke(url)
  }

  const decode = HTMLImageElement.prototype.decode
  HTMLImageElement.prototype.decode = function (this: HTMLImageElement) {
    const t = performance.now()
    const url = this.currentSrc || this.src
    return decode.call(this).finally(() => b.decodes.push({ url, ms: performance.now() - t, t }))
  }

  const bitmap = window.createImageBitmap.bind(window) as (...a: unknown[]) => Promise<ImageBitmap>
  ;(window as unknown as { createImageBitmap: unknown }).createImageBitmap = (...a: unknown[]) => {
    const t = performance.now()
    const src = a[0]
    const bytes = src instanceof Blob ? src.size : 0
    return bitmap(...a).finally(() => b.bitmaps.push({ bytes, ms: performance.now() - t, t }))
  }

  // Worker round trips (the libraw worker): time from a postMessage to the next message back, first in first out.
  const post = Worker.prototype.postMessage
  const pending = new WeakMap<Worker, number[]>()
  Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
    let queue = pending.get(this)
    if (!queue) {
      queue = []
      pending.set(this, queue)
      const q = queue
      this.addEventListener("message", () => {
        const t0 = q.shift()
        if (t0 !== undefined) b.workerCalls.push({ script: "worker", ms: performance.now() - t0, t: t0 })
      })
    }
    queue.push(performance.now())
    return (post as (...a: unknown[]) => void).apply(this, args)
  } as typeof Worker.prototype.postMessage

  const close = FileSystemWritableFileStream.prototype.close
  FileSystemWritableFileStream.prototype.close = function (this: FileSystemWritableFileStream) {
    const t = performance.now()
    return close.call(this).finally(() => b.writes.push({ ms: performance.now() - t, t }))
  }

  new PerformanceObserver(list => {
    for (const e of list.getEntries()) b.longtasks.push({ ms: e.duration, t: e.startTime })
  }).observe({ type: "longtask", buffered: true })

  for (const type of ["keydown", "pointerdown"] as const)
    window.addEventListener(
      type,
      e => b.keys.push({ key: e instanceof KeyboardEvent ? e.key : "pointer", t: e.timeStamp }),
      true
    )

  // Which photo the viewer shows: the viewer's own <img> (alt = file name), once it is opaque and decoded.
  let last = ""
  let prev = performance.now()
  const tick = (now: number) => {
    if (b.sampling) b.frames.push(now - prev)
    prev = now
    const img = document.querySelector<HTMLImageElement>("section img[alt]:not([alt=''])")
    if (img && img.complete && img.naturalWidth > 0 && getComputedStyle(img).opacity === "1") {
      const key = `${img.alt}|${img.currentSrc}`
      if (key !== last) {
        last = key
        b.shown.push({ name: img.alt, url: img.currentSrc, t: now })
      }
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
