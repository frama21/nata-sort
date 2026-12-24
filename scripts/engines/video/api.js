// ---- NATA's API over the module above (from scripts/engines/video/api.js). Contract: nata-video.d.mts ----

const MATRIX = ["bt601", "bt709", "bt2020"]

// A fresh view each time: the memory grows.
const heapOf = M => new Uint8Array(M.wasmMemory.buffer)

/**
 * Instantiates the module and binds its callbacks to a fresh state.
 * @param {ArrayBuffer | Uint8Array} [wasmBinary] the wasm file, fetched by the module when absent
 * @returns {Promise<object>} the module and its state
 */
async function instantiate(wasmBinary) {
  const state = { sources: new Map(), out: null, failure: null }
  const options = { print: () => {}, printErr: () => {} }
  if (wasmBinary) options.wasmBinary = wasmBinary
  const M = await createModule(options)
  const heap = () => heapOf(M)
  const copy = (ptr, size) => heap().slice(ptr, ptr + size)
  M.read = (id, dst, pos, len) => {
    try {
      const bytes = state.sources.get(id).read(pos, len)
      const n = Math.min(bytes.length, len)
      heap().set(n === bytes.length ? bytes : bytes.subarray(0, n), dst)
      return n
    } catch (error) {
      state.failure = error
      return -1
    }
  }
  M.onInfo = (container, duration, bitrate, video, audio) => {
    state.out = { container, duration, bitrate, tags: {}, streams: [], video, audio }
  }
  M.onTag = (key, value) => {
    if (key !== "__proto__") state.out.tags[key] = value
  }
  const decoders = []
  M.onDecoder = name => decoders.push(name)
  M._nv_decoders()
  M.onStream = (
    index,
    video,
    decodable,
    codec,
    cs,
    desc,
    descSize,
    w,
    h,
    dw,
    dh,
    rotation,
    fps,
    interlaced,
    rate,
    channels
  ) => {
    state.out.streams.push({
      index,
      kind: video ? "video" : "audio",
      codec,
      decodable: !!decodable,
      codecString: cs || null,
      description: descSize ? copy(desc, descSize) : null,
      width: w,
      height: h,
      displayWidth: dw,
      displayHeight: dh,
      rotation,
      fps,
      interlaced: !!interlaced,
      sampleRate: rate,
      channels
    })
  }
  M.onPacket = (stream, pts, dts, duration, tb, start, key, data, size) => {
    const t = Number.isNaN(pts) ? dts : pts
    state.out = {
      packet: {
        stream,
        pts: Number.isNaN(t) ? 0 : t * tb - start,
        duration: duration * tb,
        key: !!key,
        data: copy(data, size)
      },
      raw: { pts, dts, duration, side: [] }
    }
  }
  M.onSide = (type, data, size) => state.out.raw.side.push({ type, data: copy(data, size) })
  M.onPicture = (pts, width, height, data, size, matrix, full) => {
    state.out.push({ pts, width, height, data: copy(data, size), matrix: MATRIX[matrix], fullRange: !!full })
  }
  M.onSound = (pts, sampleRate, channels, left, right, samples) => {
    const plane = ptr => new Float32Array(M.wasmMemory.buffer, ptr, samples).slice()
    state.out.push({ pts, sampleRate, planes: channels > 1 ? [plane(left), plane(right)] : [plane(left)] })
  }
  return { M, state, decoders }
}

/**
 * Creates NATA's video engine. Calls on the result are synchronous (made for a Web Worker).
 * @param {object} [options] wasmBinary: the wasm file, fetched by the module when absent
 * @returns {Promise<import("./nata-video.d.mts").NataVideo>} the engine
 */
export default async function createNataVideo(options = {}) {
  const wasmBinary = options.wasmBinary
  let engine = await instantiate(wasmBinary)
  let spare = null
  const prepareSpare = () => {
    instantiate(wasmBinary).then(
      made => (spare = made),
      () => {}
    )
  }
  prepareSpare()
  let ids = 0
  const swap = () => {
    if (!engine.dead || !spare) return
    engine = spare
    spare = null
    prepareSpare()
  }

  /**
   * A trap or abort leaves the instance unusable: drop it (every file open on it) and switch to the spare.
   * @param {object} broken the instance that failed
   */
  const discard = broken => {
    broken.dead = true
    if (broken !== engine) return
    if (spare) swap()
    else prepareSpare()
  }

  return {
    /** Names of the decoders built in; codecs without one are for the user's device. */
    decoders: engine.decoders,
    /**
     * Opens a video file. Throws an Error when it cannot be read; the instance stays usable.
     * @param {import("./nata-video.d.mts").VideoSource} source the file
     * @returns {import("./nata-video.d.mts").OpenVideo} the open file
     */
    open(source) {
      swap()
      const own = engine
      const { M, state } = own
      const id = ++ids
      let ctx = 0
      let closed = false
      const run = fn => {
        if (own.dead) throw new Error("video engine: this file's decoder crashed, open it again")
        if (closed) throw new Error("video engine: the file is closed")
        state.failure = null
        try {
          return fn()
        } catch (error) {
          discard(own)
          throw new Error("video engine crashed: " + (error?.message ?? error), { cause: error })
        }
      }
      const failed = what =>
        new Error("video engine: " + what, state.failure ? { cause: state.failure } : undefined)

      state.sources.set(id, source)
      const info = run(() => {
        state.out = null
        ctx = M._nv_open(id, source.size)
        return ctx ? state.out : null
      })
      if (!info) {
        state.sources.delete(id)
        throw failed("this file cannot be read")
      }

      const hidden = new WeakMap() // packet -> the demuxer's own timestamps and side data
      const decode = (kind, packet, maxSide) => {
        const out = []
        const result = run(() => {
          let data = 0
          let side = 0
          let raw = { pts: NaN, dts: NaN, duration: 0, side: [] }
          try {
            if (packet) {
              raw = hidden.get(packet) ?? raw
              data = M._malloc(packet.data.length || 1)
              side = M._malloc(raw.side.reduce((n, s) => n + 8 + s.data.length, 1))
              if (!data || !side) throw new RangeError("out of memory")
              heapOf(M).set(packet.data, data)
              let at = side
              for (const s of raw.side) {
                const view = new DataView(M.wasmMemory.buffer, at, 8)
                view.setInt32(0, s.type, true)
                view.setInt32(4, s.data.length, true)
                heapOf(M).set(s.data, at + 8)
                at += 8 + s.data.length
              }
            }
            state.out = out
            return M._nv_decode(
              ctx,
              kind,
              data,
              packet ? packet.data.length : 0,
              raw.pts,
              raw.dts,
              raw.duration,
              packet?.key ? 1 : 0,
              side,
              raw.side.length,
              maxSide
            )
          } finally {
            M._free(data)
            M._free(side)
          }
        })
        if (result < 0) throw failed("no decoder for this stream")
        return out
      }

      return {
        info,
        /**
         * The next packet of the best video or audio stream, null at the end.
         * @returns {object | null} the packet
         */
        next: () =>
          run(() => {
            state.out = null
            if (!M._nv_next(ctx)) {
              if (state.failure) throw new Error(String(state.failure))
              return null
            }
            hidden.set(state.out.packet, state.out.raw)
            return state.out.packet
          }),
        /**
         * Seeks to the key frame at or before the time and resets the decoders.
         * @param {number} seconds the time
         */
        seek: seconds => {
          const ok = run(() => M._nv_seek(ctx, Number.isFinite(seconds) ? Math.max(seconds, 0) : 0))
          if (!ok) throw failed("cannot seek in this file")
        },
        decodeVideo: (packet, maxSide = 0) => decode(0, packet, maxSide),
        decodeAudio: packet => decode(1, packet, 0),
        close: () => {
          if (closed || own.dead) return
          run(() => M._nv_close(ctx))
          closed = true
          state.sources.delete(id)
        }
      }
    }
  }
}
