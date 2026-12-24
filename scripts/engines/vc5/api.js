// --post-js: the public API of the module. The C code leaks freely (and may trap on bad input); every call instead
// restores linear memory to its state before the first call, so later calls always work.
let snapshot, savedStack
/**
 * Ends a call with an error.
 * @param message - What went wrong.
 */
function fail(message) {
  throw new Error("vc5: " + message)
}
/**
 * Runs one call and puts linear memory back as it was.
 * @param fn - The call.
 * @returns What the call returned.
 */
function isolated(fn) {
  if (!snapshot) {
    savedStack = stackSave()
    snapshot = HEAPU8.slice(0, _sbrk(0))
  }
  try {
    return fn()
  } catch (e) {
    if (e instanceof WebAssembly.RuntimeError) throw new Error("vc5: corrupt or unsupported data", { cause: e })
    throw e
  } finally {
    HEAPU8.fill(0, snapshot.length, _sbrk(0))
    HEAPU8.set(snapshot)
    stackRestore(savedStack)
  }
}
/**
 * Copies the input into linear memory.
 * @param bytes - The VC-5 bitstream.
 * @returns Its address.
 */
function load(bytes) {
  const ptr = bytes.length ? _malloc(bytes.length) : 0
  if (!ptr) fail(bytes.length ? "out of memory" : "empty input")
  HEAPU8.set(bytes, ptr)
  return ptr
}

const DEFAULT_MAX_PIXELS = 100e6

Module["decode"] = (bytes, { cfa = "rggb", bitsPerSample = 14, maxPixels = DEFAULT_MAX_PIXELS } = {}) => {
  if ((cfa !== "rggb" && cfa !== "gbrg") || (bitsPerSample !== 12 && bitsPerSample !== 14)) {
    fail("unsupported pixel format " + cfa + " " + bitsPerSample)
  }
  return isolated(() => {
    const ptr = _vc5_decode(
      load(bytes),
      bytes.length,
      cfa === "gbrg",
      bitsPerSample,
      Math.min(maxPixels, 0x7fffffff)
    )
    const [status, width, height, data] = HEAP32.subarray(ptr >> 2, (ptr >> 2) + 4)
    if (status)
      fail(width * height > maxPixels ? "image exceeds maxPixels" : "decode failed (codec error " + status + ")")
    return { data: HEAPU16.slice(data >> 1, (data >> 1) + width * height), width, height, bitsPerSample }
  })
}
