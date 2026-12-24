import { beforeAll, describe, expect, it, mock } from "bun:test"
import type { JxlInfo } from "../../engines/jxl/nata-jxl.mjs"

let info: Partial<JxlInfo> = {}
let decodes = 0

type Decode = typeof import("../../jxl-decoder").decodeJxl
let decodeJxl: Decode

beforeAll(async () => {
  mock.module("../../engines/jxl/nata-jxl.mjs", () => ({
    default: async () => ({
      info: () => info,
      decode: () => {
        decodes++
        return { data: new Uint8Array([1, 2, 3, 4]), width: 1, height: 1, iccProfile: new Uint8Array([5]) }
      }
    })
  }))
  ;({ decodeJxl } = await import("../../jxl-decoder"))
})

const file = new File([new Uint8Array([1])], "a.jxl")

describe("decodeJxl", () => {
  it("gives upright RGBA pixels and the profile of a colour file", async () => {
    info = { width: 3, height: 2, orientation: 6, channels: 3 }
    const image = await decodeJxl(file, 512)
    expect(image).toMatchObject({ width: 2, height: 3, icc: new Uint8Array([5]) })
    expect(Array.from(image!.pixels!.data)).toEqual([1, 2, 3, 4])
  })

  it("drops the profile of a grey file, whose pixels became RGB", async () => {
    info = { width: 1, height: 1, orientation: 1, channels: 1 }
    expect((await decodeJxl(file, 512))?.icc).toBeUndefined()
  })

  it("reads the size without decoding, and refuses a huge picture", async () => {
    decodes = 0
    info = { width: 7, height: 5, orientation: 1, channels: 3 }
    expect(await decodeJxl(file, 0)).toEqual({ width: 7, height: 5 })
    info = { width: 100_000, height: 100_000, orientation: 1, channels: 3 }
    expect(await decodeJxl(file, 512)).toBeNull()
    expect(decodes).toBe(0)
  })
})
