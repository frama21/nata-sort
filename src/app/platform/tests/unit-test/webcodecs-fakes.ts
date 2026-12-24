// The device's decoders, faked: pictures come out for every chunk, sound as planes.
import { stubGlobal } from "@/test/globals"
import { FakeFrame } from "./video-fakes"

/** How the fake hardware decoders behave. */
export const device = {
  picture: "works" as "works" | "errors" | "errors-once" | "silent" | "flush-fails" | "none" | "throws",
  sound: "works" as "works" | "errors" | "none" | "throws" | "flush-fails",
  decoders: [] as FakeVideoDecoder[],
  soundDecoders: 0
}

export class FakeVideoDecoder extends EventTarget {
  static isConfigSupported = async (config: { codec: string }) => {
    if (device.picture === "throws") throw new TypeError("bad config")
    return { supported: device.picture !== "none", config }
  }
  state = "unconfigured"
  decodeQueueSize = 0
  chunks: { type: string; timestamp: number }[] = []
  init: { output: (frame: FakeFrame) => void; error: () => void }
  constructor(init: FakeVideoDecoder["init"]) {
    super()
    this.init = init
    device.decoders.push(this)
  }
  configure() {
    this.state = "configured"
  }
  decode(chunk: { type: string; timestamp: number }) {
    this.chunks.push(chunk)
    this.decodeQueueSize = 4
    setTimeout(() => {
      if (this.state === "closed") return
      this.decodeQueueSize = 0
      const once = device.picture === "errors-once" && device.decoders.length === 1
      if ((device.picture === "errors" || once) && this.chunks.length > 3) this.init.error()
      else if (device.picture !== "silent") this.init.output(new FakeFrame(null, chunk))
      this.dispatchEvent(new Event("dequeue"))
    })
  }
  async flush() {
    // As the real one: what was fed comes out before it answers.
    await new Promise(resolve => setTimeout(resolve, 5))
    if (device.picture === "flush-fails") throw new Error("flush")
  }
  close() {
    this.state = "closed"
  }
}

class FakeAudioDecoder extends EventTarget {
  static isConfigSupported = async (config: { codec: string }) => {
    if (device.sound === "throws") throw new TypeError("bad config")
    return { supported: device.sound !== "none", config }
  }
  state = "unconfigured"
  decodeQueueSize = 0
  init: { output: (data: unknown) => void; error: () => void }
  constructor(init: FakeAudioDecoder["init"]) {
    super()
    this.init = init
    device.soundDecoders++
  }
  configure() {
    this.state = "configured"
  }
  decode(chunk: { timestamp: number }) {
    this.decodeQueueSize++
    setTimeout(() => {
      if (this.state === "closed") return
      this.decodeQueueSize--
      if (device.sound === "errors") this.init.error()
      else
        this.init.output({
          timestamp: chunk.timestamp,
          sampleRate: 100,
          numberOfChannels: 2,
          numberOfFrames: 10,
          copyTo: (plane: Float32Array, options: { planeIndex: number }) => plane.fill(options.planeIndex),
          close: () => {}
        })
      this.dispatchEvent(new Event("dequeue"))
    })
  }
  async flush() {
    if (device.sound === "flush-fails") throw new Error("flush")
    await new Promise(resolve => setTimeout(resolve, 1))
  }
  close() {
    this.state = "closed"
  }
}

class FakeChunk {
  type: string
  timestamp: number
  constructor(init: { type: string; timestamp: number }) {
    this.type = init.type
    this.timestamp = init.timestamp
  }
}

/** Puts the fakes in place; call `unstubAllGlobals` afterwards. */
export const stubDevice = () => {
  device.picture = "works"
  device.sound = "works"
  device.decoders = []
  device.soundDecoders = 0
  stubGlobal("VideoFrame", FakeFrame)
  stubGlobal("VideoDecoder", FakeVideoDecoder)
  stubGlobal("AudioDecoder", FakeAudioDecoder)
  stubGlobal("EncodedVideoChunk", FakeChunk)
  stubGlobal("EncodedAudioChunk", FakeChunk)
}
