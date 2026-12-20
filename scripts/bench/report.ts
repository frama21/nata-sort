import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

// Joins the benchmark runs into one before/after table: `bun scripts/bench/report.ts <dir> [out.md]`.
// Runs are named `<label>-r<N>-cpu<C>.json`; BEFORE and AFTER (env, default baseline and after) pick the two labels to
// compare and the median over the repeats is used.
type Num = number | null
type Result = Record<string, unknown>
const dir = process.argv[2] ?? "."
const out = process.argv[3]
const BEFORE = process.env.BEFORE ?? "baseline"
const AFTER = process.env.AFTER ?? "after"

const files = readdirSync(dir).filter(f => /^[a-z0-9]+-r\d+-cpu\d+\.json$/.test(f))
const runs: Record<string, Record<string, Result[]>> = {} // `${label}-cpu${c}` -> scenario -> results
for (const f of files) {
  const m = /^([a-z0-9]+)-r\d+-cpu(\d+)\.json$/.exec(f)!
  const data = JSON.parse(readFileSync(join(dir, f), "utf8")) as { results: Record<string, Result> }
  const key = `${m[1]}-cpu${m[2]}`
  runs[key] ??= {}
  for (const [scenario, res] of Object.entries(data.results)) (runs[key][scenario] ??= []).push(res)
}

const get = (r: Result, path: string): Num => {
  let v: unknown = r
  for (const k of path.split(".")) v = (v as Record<string, unknown> | undefined)?.[k]
  return typeof v === "number" ? v : null
}
const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y)
  return s.length === 0 ? null : s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}
const med = (rs: Result[] | undefined, path: string): Num =>
  median((rs ?? []).map(r => get(r, path)).filter((x): x is number => x !== null))
const fmt = (n: Num) => (n === null ? "-" : Number.isInteger(n) ? String(n) : n.toFixed(1))
const delta = (b: Num, a: Num) =>
  b === null || a === null || b === 0
    ? "-"
    : `${((a - b) / b) * 100 > 0 ? "+" : ""}${(((a - b) / b) * 100).toFixed(0)}%`

const rows: [string, string, string][] = [
  ["Time to show a photo, median (ms)", "tts.median", "lower is better"],
  ["Time to show a photo, p95 (ms)", "tts.p95", ""],
  ["Steps whose photo was never shown", "skipped", "the user moved on before it was ready"],
  ["Image decodes (count)", "imageDecode.n", ""],
  ["Image decode time, total (ms)", "imageDecode.total", ""],
  ["Wasted decodes (photo never shown)", "wastedDecodes.n", ""],
  ["Wasted decode time (ms)", "wastedDecodes.ms", ""],
  ["Images loaded in the grid, after the last page", "imagesLoadedLast", ""],
  ["RAW embedded-preview decodes (count)", "bitmapDecode.n", "createImageBitmap calls"],
  ["RAW embedded-preview decode, median (ms)", "bitmapDecode.median", ""],
  ["RAW embedded-preview decode, total (ms)", "bitmapDecode.total", ""],
  ["libraw worker round trips (count)", "workerRoundTrip.n", ""],
  ["libraw worker time, total (ms)", "workerRoundTrip.total", ""],
  ["Long tasks (count)", "longTasks.n", "main thread blocked > 50 ms"],
  ["Long task time, total (ms)", "longTasks.totalMs", ""],
  ["Frame time, p95 (ms)", "frames.p95", ""],
  ["Frames over 50 ms", "frames.over50ms", ""],
  ["Object URLs created", "urls.created", ""],
  ["Object URLs revoked", "urls.revoked", ""],
  ["Object URLs, peak active", "urls.peakActive", ""],
  ["Browser memory (PSS), peak (MB)", "pssMB.peak", "all browser processes"],
  ["Browser memory (PSS), average (MB)", "pssMB.avg", ""],
  ["Browser memory (PSS), end (MB)", "pssMB.end", ""],
  ["JS heap, peak (MB)", "heapMB.peak", ""],
  ["JS heap, end (MB)", "heapMB.end", ""],
  ["Catalog/DB writes (count)", "writes.n", "file close() calls"],
  ["Catalog/DB write time, median (ms)", "writes.median", ""],
  ["Catalog/DB write time, total (ms)", "writes.total", ""]
]

const lines: string[] = []
for (const cpu of [1, 4]) {
  const before = runs[`${BEFORE}-cpu${cpu}`]
  const after = runs[`${AFTER}-cpu${cpu}`]
  if (!before) continue
  lines.push(`## CPU throttle ${cpu}x`, "")
  for (const scenario of Object.keys(before)) {
    const b = before[scenario]
    const a = after?.[scenario]
    lines.push(
      `### ${scenario}`,
      "",
      `Repeats: before ${b.length}, after ${a?.length ?? 0}. Median over repeats.`,
      "",
      "| Metric | Before | After | Change | Note |",
      "|---|---:|---:|---:|---|"
    )
    for (const [label, path, note] of rows) {
      const last = (rs: Result[] | undefined) =>
        median(
          (rs ?? [])
            .map(r => (r.imagesLoadedPerPage as number[] | undefined)?.at(-1))
            .filter((x): x is number => typeof x === "number")
        )
      const bv = path === "imagesLoadedLast" ? last(b) : med(b, path)
      const av = path === "imagesLoadedLast" ? last(a) : med(a, path)
      if (bv === null && av === null) continue
      if (bv === 0 && av === 0) continue
      lines.push(`| ${label} | ${fmt(bv)} | ${fmt(av)} | ${delta(bv, av)} | ${note} |`)
    }
    if (scenario === "jpeg6-steps500") {
      lines.push(
        "",
        "Memory over the rate-and-advance steps (max in a window around each point):",
        "",
        "| Step | PSS before (MB) | PSS after (MB) | Heap before (MB) | Heap after (MB) | Active URLs before | Active URLs after |",
        "|---:|---:|---:|---:|---:|---:|---:|"
      )
      const curve = (rs: Result[] | undefined) => (rs ?? []).map(r => (r.curve as Record<string, number>[]) ?? [])
      const steps = (b?.length ? (b[0].curve as { step: number }[]) : []).map(c => c.step)
      for (const [i, step] of steps.entries()) {
        const col = (rs: Result[] | undefined, k: string) =>
          median(
            curve(rs)
              .map(c => c[i]?.[k])
              .filter((x): x is number => typeof x === "number")
          )
        lines.push(
          `| ${step} | ${fmt(col(b, "pssMB"))} | ${fmt(col(a, "pssMB"))} | ${fmt(col(b, "heapMB"))} | ${fmt(col(a, "heapMB"))} | ${fmt(col(b, "activeUrls"))} | ${fmt(col(a, "activeUrls"))} |`
        )
      }
    }
    lines.push("")
  }
}
const md = lines.join("\n")
if (out) writeFileSync(out, md)
else console.log(md)
