// Hand-written glue for nata-jxl.wasm (jxl-rs behind a C ABI, built by scripts/engines/jxl/build.sh). Synchronous
// after creation; meant for a Web Worker.

const FORMATS = { u8: [0, Uint8Array], u16: [1, Uint16Array], f16: [2, Uint16Array], f32: [3, Float32Array] }
const PRIMARIES = ["custom", "srgb", "bt2100", "p3"]
const WHITE_POINTS = ["custom", "d65", "e", "dci"]
const TRANSFERS = ["gamma", "bt709", "linear", "srgb", "pq", "dci", "hlg"]

export default async function createNataJxl({ wasmBinary } = {}) {
  const source = wasmBinary ?? (await fetchWasm())
  const { instance } = await WebAssembly.instantiate(source, {})
  let wasm = instance.exports

  const bytesAt = (ptr, len) => new Uint8Array(wasm.memory.buffer, ptr >>> 0, len >>> 0)

  // Runs one wasm call. A trap (panic or out of memory) leaves the Rust state unusable, so the instance is dropped.
  function call(bytes, maxPixels, run) {
    if (!wasm) throw new Error("nata-jxl: instance is disposed or dead, create a new one")
    if (!Number.isInteger(maxPixels) || maxPixels < 1) throw new Error("nata-jxl: maxPixels must be a positive integer")
    let failure
    try {
      const at = wasm.rj_input(bytes.length) >>> 0
      if (!at) failure = "out of memory"
      else {
        bytesAt(at, bytes.length).set(bytes)
        if (run(Math.min(maxPixels, 0x7fffffff)) !== 0)
          failure = new TextDecoder().decode(bytesAt(wasm.rj_error(), wasm.rj_error_len()))
      }
    } catch (cause) {
      wasm = null
      throw new Error("nata-jxl: decoder crashed, create a new instance", { cause })
    }
    if (failure) throw new Error("nata-jxl: " + failure)
  }

  function header() {
    const m = new Uint32Array(wasm.memory.buffer, wasm.rj_meta() >>> 0, 15)
    const icc = bytesAt(wasm.rj_icc(), wasm.rj_icc_len())
    return {
      width: m[0],
      height: m[1],
      bitsPerSample: m[2],
      floatSamples: m[3] === 1,
      channels: m[4],
      hasAlpha: m[5] === 1,
      alphaPremultiplied: m[9] === 1,
      orientation: m[6],
      isXyb: m[7] === 1,
      animated: m[8] === 1,
      iccProfile: icc.length ? icc.slice() : null,
      colorEncoding: colorEncoding(m)
    }
  }

  return {
    get dead() {
      return wasm === null
    },
    info(bytes, maxPixels) {
      call(bytes, maxPixels, limit => wasm.rj_info(limit))
      return header()
    },
    decode(bytes, { format, channels, applyOrientation, maxPixels }) {
      const [code, TypedArray] = FORMATS[format] ?? []
      if (!TypedArray || ![1, 3, 4].includes(channels)) throw new Error("nata-jxl: unknown format or channel count")
      call(bytes, maxPixels, limit => wasm.rj_decode(code, channels, applyOrientation ? 1 : 0, limit))
      const { width, height, bitsPerSample, floatSamples, iccProfile, colorEncoding } = header()
      const length = wasm.rj_data_len() / TypedArray.BYTES_PER_ELEMENT
      const data = new TypedArray(wasm.memory.buffer, wasm.rj_data() >>> 0, length).slice()
      return { data, width, height, channels, bitsPerSample, floatSamples, iccProfile, colorEncoding }
    },
    dispose() {
      wasm = null
    }
  }
}

async function fetchWasm() {
  const response = await fetch(new URL("./nata-jxl.wasm", import.meta.url))
  if (!response.ok) throw new Error(`nata-jxl: cannot load the wasm (${response.status})`)
  return response.arrayBuffer()
}

function colorEncoding(m) {
  const kind = m[10]
  if (kind === 0) return null
  const primaries = kind === 1 ? PRIMARIES[m[11]] : null
  const whitePoint = kind === 3 ? null : WHITE_POINTS[m[12]]
  const transfer = kind === 3 ? null : TRANSFERS[m[13]]
  let name = "other"
  if (kind === 2) name = "grey"
  else if (kind === 1) {
    if (transfer === "linear") name = "linear"
    else if (whitePoint === "d65" && primaries === "bt2100") name = "rec2020"
    else if (whitePoint === "d65" && transfer === "srgb" && primaries === "srgb") name = "srgb"
    else if (whitePoint === "d65" && transfer === "srgb" && primaries === "p3") name = "display-p3"
  }
  const gamma = transfer === "gamma" ? new Float32Array(Uint32Array.of(m[14]).buffer)[0] : null
  return { name, primaries, whitePoint, transfer, gamma }
}
