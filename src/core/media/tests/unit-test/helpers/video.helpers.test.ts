import { describe, expect, it } from "bun:test"

import { codecName, needsVideoEngine } from "../../../helpers"

describe("needsVideoEngine", () => {
  it.each(["a.AVI", "a.wmv", "a.flv", "a.mpg", "a.mpeg", "a.mpe", "a.vob", "a.ts", "a.mts", "a.m2ts", "a.mxf"])(
    "is true for %s",
    name => expect(needsVideoEngine(name)).toBe(true)
  )
  it.each(["a.mp4", "a.mov", "a.webm", "a.mkv", "avi", "a.3gp"])("is false for %s", name =>
    expect(needsVideoEngine(name)).toBe(false)
  )
})

describe("codecName", () => {
  it.each([
    ["h264", "H.264"],
    ["aac_latm", "AAC"],
    ["cavs", "CAVS"]
  ])("names %s", (codec, name) => expect(codecName(codec)).toBe(name))
})
