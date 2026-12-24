// NATA ships no decoder for codecs under patents still in force (or unclear): the user's device decodes those.
// Fails when the built video engine contains one. Run: bun test scripts/engines/codecs.test.ts
import { expect, test } from "bun:test"
import createNataVideo from "../../src/app/platform/engines/video/nata-video.mjs"

const OUT =
  /^(h264|hevc|libde265|aac|dca|dts|truehd|mlp|qcelp|vc1|wmv3|wmapro|wmavoice|wmalossless|dnx|opus|libopus|vp8|vp9|libvpx|cfhd|cineform|av1|libdav1d|libaom)/

test("the video engine holds no decoder for a paid codec", async () => {
  const url = new URL("../../src/app/platform/engines/video/nata-video.wasm", import.meta.url)
  const { decoders } = await createNataVideo({ wasmBinary: await Bun.file(url).bytes() })
  expect(decoders.filter(name => OUT.test(name))).toEqual([])
  // the list is real, and what is free of those patents stays
  for (const name of ["mpeg2video", "mpeg4", "prores", "vp6", "ac3", "eac3", "amrnb", "vorbis"])
    expect(decoders).toContain(name)
})
