import { describe, expect, it } from "bun:test"

import { getFileFormatInfo, isPreviewable, isSupportedImage, needsDecoder, needsThumbnail } from "@/core/media"

import { ALL_EXTENSIONS } from "../../../constants/index.ts"

describe("file format registry", () => {
  it.each(["photo.jpg", "PHOTO.JPG", "clip.mp4", "IMG_0001.CR3", "scan.dng", "logo.svg"])("supports %s", name => {
    expect(isSupportedImage(name)).toBe(true)
    expect(getFileFormatInfo(name)).not.toBeNull()
  })

  it.each(["notes.txt", "archive.zip", "noextension", ".nata-sort-db.json", "nata-sort-db.json"])(
    "ignores %s",
    name => {
      expect(isSupportedImage(name)).toBe(false)
      expect(getFileFormatInfo(name)).toBeNull()
    }
  )

  it("classifies RAW files as RAW", () => {
    expect(getFileFormatInfo("IMG_0001.NEF")?.category).toBe("raw")
  })

  it.each(["a.heic", "a.hif", "a.tif", "a.jp2", "a.j2k", "a.nef", "a.mos"])(
    "leaves the picture of %s to the decoder",
    name => {
      expect(isSupportedImage(name)).toBe(true)
      expect(isPreviewable(name)).toBe(false)
      expect(needsDecoder(getFileFormatInfo(name)!)).toBe(true)
      expect(needsThumbnail(getFileFormatInfo(name)!)).toBe(true)
    }
  )

  it.each(["a.jpg", "a.jfif", "a.jxl", "a.svg"])("shows %s from the file itself", name => {
    expect(isPreviewable(name)).toBe(true)
    expect(needsThumbnail(getFileFormatInfo(name)!)).toBe(false)
  })

  it.each(["a.mp4", "a.MTS", "a.mxf", "a.insv", "a.360"])(
    "plays %s from the file but makes its thumbnail",
    name => {
      expect(isPreviewable(name)).toBe(true)
      expect(needsDecoder(getFileFormatInfo(name)!)).toBe(false)
      expect(needsThumbnail(getFileFormatInfo(name)!)).toBe(true)
    }
  )

  it("gives every extension to one format only", () => {
    const all = ALL_EXTENSIONS
    expect(new Set(all).size).toBe(all.length)
  })
})
