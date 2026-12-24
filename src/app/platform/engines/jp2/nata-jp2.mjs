// Hand-written glue for nata-jp2.wasm (hayro-jpeg2000 behind a C ABI, built by scripts/engines/jp2/build.sh). Calls are
// synchronous after creation; meant for a Web Worker. Every call runs in a fresh instance of the compiled module, so a
// trap (bad input, out of memory) cannot poison later calls and the memory of a large image is released.

const SPACES = ["unknown", "srgb", "grey", "ycc", "cmyk"]
const DEFAULT_MAX_PIXELS = 100e6

let fetched

export default async function createNataJp2({ wasmBinary } = {}) {
  const module = wasmBinary ? await WebAssembly.compile(wasmBinary) : await (fetched ??= fetchAndCompile())

  function call(bytes, decode, reduce, maxPixels) {
    if (!bytes.length) throw new Error("jp2: empty input")
    let wasm, meta
    try {
      wasm = new WebAssembly.Instance(module, {}).exports
      const at = wasm.rj_input(bytes.length) >>> 0
      if (at) {
        new Uint8Array(wasm.memory.buffer, at, bytes.length).set(bytes)
        const limit = Math.max(0, Math.min(maxPixels, 0x7fffffff))
        const ptr = wasm.rj_run(at, bytes.length, decode, Math.max(0, reduce | 0), limit) >>> 0
        meta = new Uint32Array(wasm.memory.buffer, ptr, 14)
      }
    } catch (cause) {
      throw new Error("jp2: corrupt or unsupported data", { cause })
    }
    if (!meta) throw new Error("jp2: out of memory")
    const bytesAt = (ptr, len) => new Uint8Array(wasm.memory.buffer, ptr, len)
    const [status, width, height, components, bitsPerSample, signed, space, alpha, resolutions] = meta
    if (status) throw new Error("jp2: " + new TextDecoder().decode(bytesAt(meta[13], status)))
    const image = {
      width,
      height,
      components,
      bitsPerSample,
      signed: signed === 1,
      colorSpace: SPACES[space],
      iccProfile: meta[10] ? bytesAt(meta[9], meta[10]).slice() : null,
      hasAlpha: alpha === 1
    }
    if (!decode) return { ...image, resolutions }
    const copy = bytesAt(meta[11], meta[12]).slice()
    return { data: bitsPerSample > 8 ? new Uint16Array(copy.buffer) : copy, ...image }
  }

  return {
    info: bytes => call(bytes, 0, 0, 0),
    decode: (bytes, { reduce = 0, maxPixels = DEFAULT_MAX_PIXELS } = {}) => call(bytes, 1, reduce, maxPixels)
  }
}

async function fetchAndCompile() {
  try {
    const response = await fetch(new URL("./nata-jp2.wasm", import.meta.url))
    if (!response.ok) throw new Error(`jp2: cannot load the wasm (${response.status})`)
    return await WebAssembly.compile(await response.arrayBuffer())
  } catch (error) {
    fetched = undefined
    throw error
  }
}
