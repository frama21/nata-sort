// Check of the built engine on real files: bun scripts/engines/video/check.mjs [--side=N] file...
// Opens each file, decodes pictures and sound at the start, after a seek to the middle and near the end.
import { closeSync, fstatSync, openSync, readFileSync, readSync } from "node:fs"
import createNataVideo from "../../../src/app/platform/engines/video/nata-video.mjs"

const wasm = readFileSync(new URL("../../../src/app/platform/engines/video/nata-video.wasm", import.meta.url))
const engine = await createNataVideo({ wasmBinary: wasm })
const args = process.argv.slice(2)
const maxSide = Number(args.find(a => a.startsWith("--side="))?.slice(7) ?? 0)
let failures = 0
const rows = []

/**
 * Decodes up to `want` pictures (and the sound met on the way) from the current position.
 * @param {import("../../../src/app/platform/engines/video/nata-video.mjs").OpenVideo} video the open file
 * @param {number} want how many pictures
 * @returns {object} what was decoded
 */
function run(video, want) {
  const r = {
    frames: 0,
    sounds: 0,
    samples: 0,
    seconds: 0,
    first: null,
    last: null,
    size: "",
    peak: 0,
    packets: 0
  }
  const { info } = video
  const take = pictures => {
    for (const p of pictures) {
      if (p.data.length !== p.width * p.height + 2 * ((p.width + 1) >> 1) * ((p.height + 1) >> 1))
        throw new Error("wrong I420 size")
      r.frames++
      r.first ??= p.pts
      r.last = p.pts
      r.size = p.width + "x" + p.height + " " + p.matrix + (p.fullRange ? " full" : "")
    }
  }
  const video_ = info.streams.find(s => s.index === info.video)
  const audio = info.streams.find(s => s.index === info.audio)
  const supported = s => s?.decodable
  while (r.packets < 20000) {
    if (supported(video_) ? r.frames >= want : supported(audio) ? r.sounds >= want : r.packets >= want) break
    const packet = video.next()
    if (!packet) {
      const t = performance.now()
      if (supported(video_)) take(video.decodeVideo(null, maxSide))
      r.seconds += (performance.now() - t) / 1000
      break
    }
    r.packets++
    if (packet.stream === info.video && supported(video_)) {
      const t = performance.now()
      take(video.decodeVideo(packet, maxSide))
      r.seconds += (performance.now() - t) / 1000
    } else if (packet.stream === info.audio && supported(audio)) {
      for (const s of video.decodeAudio(packet)) {
        r.sounds++
        r.samples += s.planes[0].length
        for (const v of s.planes[0]) r.peak = Math.max(r.peak, Math.abs(v))
        if (!supported(video_)) r.first ??= s.pts
      }
    }
  }
  return r
}

for (const path of args.filter(a => !a.startsWith("--"))) {
  const fd = openSync(path, "r")
  let reads = 0
  let bytes = 0
  const source = {
    size: fstatSync(fd).size,
    read(offset, length) {
      const out = new Uint8Array(length)
      const n = readSync(fd, out, 0, length, offset)
      reads++
      bytes += n
      return out.subarray(0, n)
    }
  }
  const name = path.split("/").pop()
  const row = { name, what: "-", open: "no", seek: "-", decode: "-", fps: "-", note: "" }
  rows.push(row)
  try {
    const t = performance.now()
    const video = engine.open(source)
    const openMs = Math.round(performance.now() - t)
    const { info } = video
    const main = info.streams.filter(s => s.index === info.video || s.index === info.audio)
    row.open = "yes"
    const missing = main.filter(s => !s.decodable).map(s => s.codec)
    if (missing.length) row.note = "device: " + missing.join(", ")
    row.what = `${info.container}, ${main.map(s => s.codec + (s.kind === "video" ? ` ${s.width}x${s.height}` : "")).join(" + ")}`
    console.log(
      `\n== ${name} (${(source.size / 1e6).toFixed(1)} MB) ${info.container} ${info.duration.toFixed(2)} s, open ${openMs} ms`
    )
    for (const s of info.streams) {
      const best = s.index === info.video || s.index === info.audio ? "*" : " "
      const what =
        s.kind === "video"
          ? `${s.decodable ? "" : "NO DECODER "}${s.width}x${s.height} -> ${s.displayWidth}x${s.displayHeight} rot ${s.rotation} ${s.fps.toFixed(2)} fps${s.interlaced ? " interlaced" : ""}`
          : `${s.decodable ? "" : "NO DECODER "}${s.sampleRate} Hz ${s.channels} ch`
      console.log(
        ` ${best}${s.index} ${s.kind} ${s.codec} [${s.codecString ?? "-"}${s.description ? " +desc " + s.description.length : ""}] ${what}`
      )
    }
    for (const [label, at, want] of [
      ["start", 0, 240],
      ["middle", info.duration / 2, 30],
      ["end", info.duration - 2, 30]
    ]) {
      if (label !== "start") video.seek(Math.max(at, 0))
      const r = run(video, want)
      const picture = info.streams.find(s => s.index === info.video)
      const sound = info.streams.find(s => s.index === info.audio)
      // a stream without a decoder must still be described and demuxed
      const bad =
        (picture && !(picture.width && picture.height)) ||
        (sound && !["dts", "aac_latm"].includes(sound.codec) && !(sound.sampleRate && sound.channels)) ||
        !r.packets ||
        (picture?.decodable && !r.frames) ||
        (sound?.decodable && !r.sounds && label === "start")
      if (bad) failures++
      if (bad) row.note = "FAIL " + label
      else if (label === "start") {
        row.decode = [r.frames && "video", r.sounds && "audio"].filter(Boolean).join("+")
        if (r.frames && r.seconds) {
          const fps = r.frames / r.seconds
          row.fps = fps.toFixed(0) + (picture?.fps ? ` (${(fps / picture.fps).toFixed(1)}x)` : "")
        }
      } else if (label === "middle") row.seek = `${at.toFixed(1)}>${r.first?.toFixed(1) ?? "-"}`
      console.log(
        `  ${label}${label === "start" ? "" : " @" + Math.max(at, 0).toFixed(1)}: ${r.frames} pictures ${r.size} pts ${r.first?.toFixed(3)}..${r.last?.toFixed(3)}, ` +
          `${r.frames ? (r.frames / r.seconds).toFixed(0) + " fps" : ""}, ${r.sounds} sounds ${r.samples} samples peak ${r.peak.toFixed(2)}${bad ? "  FAIL" : ""}`
      )
    }
    video.close()
    console.log(`  ${reads} reads, ${(bytes / 1e6).toFixed(1)} MB read`)
  } catch (error) {
    failures++
    console.log(`\n== ${name}: FAIL ${error.message}`)
    row.note = error.message
  }
  closeSync(fd)
}
console.log(
  "\n| file | container, codecs | opens | decodes | seek asked>got (s) | fps (x real time) | note |\n|---|---|---|---|---|---|---|"
)
for (const r of rows)
  console.log(`| ${r.name} | ${r.what} | ${r.open} | ${r.decode} | ${r.seek} | ${r.fps} | ${r.note} |`)
console.log(`\n${failures} failure(s)`)
process.exit(failures ? 1 : 0)
