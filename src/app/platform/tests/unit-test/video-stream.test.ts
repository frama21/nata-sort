import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test"

import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import { createVideoStream, type VideoStream } from "../../video-stream"
import { UnsupportedCodec } from "../../video-webcodecs"
import { audioStream, fakeVideo, openFrames, ownStreams, resetFrames, stream } from "./video-fakes"
import { device, stubDevice } from "./webcodecs-fakes"

beforeEach(() => {
  resetFrames()
  stubDevice()
})

afterEach(() => unstubAllGlobals())

const make = (options: Parameters<typeof fakeVideo>[0] = {}) => {
  const made = fakeVideo(options)
  return { ...made, started: createVideoStream(made.open) }
}

const times = (answer: { frames: { pts: number }[] }) => answer.frames.map(f => f.pts)

/** Pulls until the end; returns every picture's time and closes the frames. */
const drain = async (made: VideoStream) => {
  const pictures: number[] = []
  let sound = 0
  for (let turn = 0, audioUntil = 0; turn < 300; turn++) {
    const answer = await made.pull(4, (audioUntil += 0.5))
    pictures.push(...times(answer))
    sound += answer.sounds.length
    for (const f of answer.frames) f.frame.close()
    if (answer.end) return { pictures, sound, blend: answer.blend }
  }
  throw new Error("no end")
}

const all = Array.from({ length: 20 }, (_, i) => i / 10)
const unsupported = (codec: string) => expect.objectContaining({ codec })

describe("createVideoStream with the device's decoders", () => {
  it("decodes H.264 and AAC there, key frame first", async () => {
    const { started, calls } = make()
    const made = await started
    const first = await made.pull(4, 1)
    expect(times(first).slice(0, 4)).toEqual([0, 0.1, 0.2, 0.3])
    expect(first.sounds[0]).toMatchObject({ pts: 0, sampleRate: 100 })
    expect(first.sounds[0].planes.map(p => p[0])).toEqual([0, 1])
    expect(first.blend).toBe(false)
    expect(device.decoders[0].chunks[0]).toMatchObject({ type: "key", timestamp: 0 })
    for (const f of first.frames) f.frame.close()
    const rest = await drain(made)
    expect([...times(first), ...rest.pictures]).toEqual(all)
    expect(first.sounds.length + rest.sound).toBe(20)
    expect(calls.decoded).toBe(0)
    expect(made.soundUnsupported).toBeUndefined()
    made.close()
    expect(openFrames).toBe(0)
  })

  it.each(["none", "throws"] as const)("says the codec when the device's answer is %s", async how => {
    device.picture = how
    await expect(make().started).rejects.toEqual(unsupported("h264"))
  })

  it("says the codec without WebCodecs, a codec string, or any picture from a decoder that claimed it", async () => {
    await expect(make({ streams: [stream({ codecString: null })] }).started).rejects.toEqual(unsupported("h264"))
    stubGlobal("VideoDecoder", undefined)
    await expect(make().started).rejects.toBeInstanceOf(UnsupportedCodec)
    stubDevice()
    device.picture = "silent"
    const made = await make({ streams: [stream()] }).started
    await expect(drain(made)).rejects.toEqual(unsupported("h264"))
  }, 30_000)

  it("ends normally when only emptying the decoder fails, after its pictures came out", async () => {
    device.picture = "flush-fails"
    const made = await make({ streams: [stream()] }).started
    expect((await drain(made)).pictures).toEqual(all)
  })

  it("starts again at the next key frame after a bad picture, and gives up after three", async () => {
    device.picture = "errors-once"
    const made = await make({ seconds: 4 }).started
    const { pictures } = await drain(made)
    expect(pictures).toContain(3.9)
    expect(device.decoders.length).toBeGreaterThan(1)
    device.picture = "errors"
    const bad = await make({ seconds: 12 }).started
    await expect(drain(bad)).rejects.toThrow("damaged video")
  })

  it("plays the picture without a sound the device cannot decode, and says so", async () => {
    for (const how of ["none", "throws"] as const) {
      device.sound = how
      const made = await make().started
      expect(made.soundUnsupported).toBe("aac")
      const { pictures, sound } = await drain(made)
      expect([pictures.length, sound]).toEqual([20, 0])
    }
    const latm = await make({ streams: [stream(), audioStream({ codec: "aac_latm", codecString: null })] }).started
    expect(latm.soundUnsupported).toBe("aac_latm")
    stubGlobal("AudioDecoder", undefined)
    expect((await make().started).soundUnsupported).toBe("aac")
  })

  it("gives the sound up after it failed a few times, and says so then", async () => {
    device.sound = "errors"
    const made = await make().started
    expect(made.soundUnsupported).toBeUndefined()
    const { sound } = await drain(made)
    expect(sound).toBe(0)
    expect(made.soundUnsupported).toBe("aac")
  })

  it("copes with a sound decoder that cannot be emptied or configured", async () => {
    device.sound = "flush-fails"
    expect((await drain(await make({ streams: [audioStream()] }).started)).sound).toBeGreaterThan(0)
    stubGlobal(
      "EncodedAudioChunk",
      class {
        constructor() {
          throw new Error("bad packet")
        }
      }
    )
    const made = await make().started
    await drain(made)
    expect(made.soundUnsupported).toBe("aac")
  })

  it("times the sound that a stream left untimed from the one before", async () => {
    const made = fakeVideo({ streams: [audioStream()] })
    // Only every fifth packet carries a time of its own.
    for (const [i, packet] of made.packets.entries()) if (i % 5) packet.pts = 0
    const answer = await (await createVideoStream(made.open)).pull(0, 10)
    expect(answer.sounds.map(s => Math.round(s.pts * 10) / 10)).toEqual(
      Array.from({ length: 20 }, (_, i) => i / 10)
    )
  })

  it("shows the message for a file of sound only that nothing can decode", async () => {
    device.sound = "none"
    await expect(make({ streams: [audioStream()] }).started).rejects.toEqual(unsupported("aac"))
    await expect(make({ streams: [] }).started).rejects.toEqual(unsupported(""))
    device.picture = "none"
    await expect(make({ streams: [stream({ codec: "mpeg4" })] }).started).rejects.toEqual(unsupported("mpeg4"))
  })

  it("blends the fields of interlaced H.264", async () => {
    const made = await make({ streams: [stream({ interlaced: true, description: new Uint8Array([1]) })] }).started
    expect((await drain(made)).blend).toBe(true)
  })
})

describe("createVideoStream with NATA's decoders", () => {
  it("leaves the device alone, interlaced pictures too", async () => {
    device.picture = "none"
    device.sound = "none"
    for (const interlaced of [false, true]) {
      const [picture, sound] = ownStreams()
      const { started, calls } = make({ streams: [{ ...picture, interlaced }, sound] })
      const { pictures, sound: heard, blend } = await drain(await started)
      expect([pictures, heard, blend]).toEqual([all, 20, false])
      expect(calls.maxSides[0]).toBe(1920)
    }
    expect(device.decoders).toHaveLength(0)
  })

  it.each(["errors", "silent", "flush-fails"] as const)(
    "takes over when the device's decoder %s on a codec both have",
    async how => {
      device.picture = how
      const { started, calls } = make({ seconds: 12, streams: [stream({ codec: "mpeg4", decodable: true })] })
      const { pictures } = await drain(await started)
      expect(calls.decoded).toBeGreaterThan(0)
      expect(pictures).toEqual(Array.from({ length: 120 }, (_, i) => i / 10))
    },
    20_000
  )
})

describe("createVideoStream: a slow machine", () => {
  it("jumps to the newest key frame the clock has passed when far behind", async () => {
    const { started, calls } = make({ seconds: 6, streams: ownStreams() })
    const made = await started
    await made.pull(1, 0.5)
    const answer = await made.pull(2, 3, 2.5)
    expect(times(answer)).toEqual([2, 2.1])
    expect(calls.decoded).toBe(3)
  })

  it("leaves pictures nothing is built on away from the device when a little behind", async () => {
    const made = fakeVideo({ streams: [stream()] })
    // Every other picture of an Annex B stream: nal_ref_idc 0.
    for (const [i, packet] of made.packets.entries()) packet.data = new Uint8Array([0, 0, 1, i % 2 ? 1 : 0x41, 0])
    const player = await createVideoStream(made.open)
    await player.pull(1, 0)
    const fed = () => device.decoders[0].chunks.map(chunk => chunk.timestamp / 1e6)
    const before = fed().length
    await player.pull(2, 0, 0.45)
    expect(fed().slice(before)).not.toContain(0.3)
    player.close()
  })

  it("hands over what it has when one answer takes too long", async () => {
    let clock = 0
    const spy = spyOn(performance, "now").mockImplementation(() => (clock += 50))
    const answer = await (await make({ streams: ownStreams() }).started).pull(8, 0)
    spy.mockRestore()
    expect(answer.frames).toHaveLength(1)
  })
})

describe("createVideoStream: seeking", () => {
  it.each([
    ["device", [stream(), audioStream()]],
    ["engine", ownStreams()]
  ] as const)("is exact (%s)", async (_, streams) => {
    const { started, calls } = make({ streams: [...streams] })
    const made = await started
    await made.pull(2, 0.2)
    made.seek(1.55)
    const answer = await made.pull(2, 1.8)
    const later = await made.pull(2, 1.8)
    expect(calls.seeks).toEqual([1.55])
    expect(times(answer)[0]).toBe(1.5)
    expect([...answer.sounds, ...later.sounds][0].pts).toBe(1.5)
  })

  it("shows the last picture after a seek past the end", async () => {
    const made = await make({ streams: ownStreams() }).started
    made.seek(2)
    const answer = await made.pull(4, 3)
    expect(times(answer)).toEqual([1.9])
    expect(answer.end).toBe(true)
    made.close()
  })
})

describe("createVideoStream: one kind only", () => {
  it("plays sound without a picture", async () => {
    const made = await make({ streams: [audioStream()] }).started
    const answer = await made.pull(0, 10)
    expect(answer.sounds).toHaveLength(20)
    expect(answer.end).toBe(true)
  })

  it("plays a picture without sound, with 25 fps assumed when unknown", async () => {
    const made = await make({ streams: [stream({ fps: 0 })] }).started
    const { pictures, sound } = await drain(made)
    expect([pictures.length, sound]).toEqual([20, 0])
  })
})
