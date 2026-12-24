import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "bun:test"

import { makePhoto } from "@/test/sorter-views-fakes"

import { MetadataPanel } from "../../../components"

/** The text of the value cell next to a row label. */
const value = (label: string) =>
  screen.getAllByText(label).find(el => el.tagName === "SPAN")?.nextElementSibling?.textContent

describe("MetadataPanel", () => {
  it("asks for a photo when none is current", () => {
    render(<MetadataPanel photo={null} />)
    expect(screen.getByText("Select a photo to view its metadata")).toBeInTheDocument()
  })

  it("lists the file and camera facts of a photo, with the capture date", () => {
    const photo = makePhoto("a.jpg", "standard", {
      fileSize: 2048,
      megapixels: 12,
      dimensions: { width: 4000, height: 3000 },
      dateTaken: "2023:01:02 13:04:05",
      cameraMake: "NIKON CORPORATION",
      cameraModel: "NIKON D750",
      lens: "50mm",
      iso: 200,
      shutterSpeed: "1/250",
      aperture: "f/2.8",
      focalLength: "50"
    })
    render(<MetadataPanel photo={photo} />)
    expect(screen.getByText("a.jpg")).toBeInTheDocument()
    expect(value("Size")).toBe("2 KB")
    expect(value("Dimensions")).toBe("4000 × 3000")
    expect(value("Megapixel")).toBe("12 MP")
    expect(value("Date")).toContain("2023")
    expect(value("Camera")).toBe("NIKON D750")
    expect(value("Lens")).toBe("50mm")
    expect(value("ISO")).toBe("200")
    expect(screen.queryByText("Duration")).toBeNull()
  })

  it("falls back to the modified date, joins a make and model that do not repeat, and reads None for blanks", () => {
    const photo = makePhoto("b.jpg", "standard", { cameraMake: " Canon ", cameraModel: "EOS R5" })
    render(<MetadataPanel photo={photo} />)
    expect(value("Date")).toContain("2024")
    expect(value("Camera")).toBe("Canon EOS R5")
    expect(value("Dimensions")).toBe("None")
    expect(value("Megapixel")).toBe("None")
    expect(value("Lens")).toBe("None")
  })

  it("shows a make or a model alone", () => {
    const { unmount } = render(<MetadataPanel photo={makePhoto("c.jpg", "standard", { cameraMake: "Sony" })} />)
    expect(value("Camera")).toBe("Sony")
    unmount()
    render(<MetadataPanel photo={makePhoto("d.jpg", "standard", { cameraModel: "A7" })} />)
    expect(value("Camera")).toBe("A7")
  })

  it("marks the dimensions of a HEIC as being calculated too", () => {
    const photo = makePhoto("a.heic")
    render(
      <MetadataPanel photo={{ ...photo, format: { ...photo.format, decoder: "heic", previewable: false } }} />
    )
    expect(screen.getAllByRole("status", { name: "Calculating…" })).toHaveLength(2)
  })

  it("marks the dimensions of a RAW as being calculated until they resolve", () => {
    render(<MetadataPanel photo={makePhoto("r.nef", "raw")} />)
    expect(screen.getAllByRole("status", { name: "Calculating…" })).toHaveLength(2)
  })

  it("shows the duration, bitrate and codecs of a video", () => {
    const photo = makePhoto("v.mp4", "video", {
      duration: 65,
      bitrate: 19_500_000,
      fps: 30,
      videoCodec: "h264",
      audioCodec: "aac",
      dimensions: { width: 1920, height: 1080 }
    })
    render(<MetadataPanel photo={photo} />)
    expect(value("Duration")).toBe("1:05")
    expect(value("Bitrate")).toBe("19.5 Mbps")
    expect(value("FPS")).toBe("30")
    expect(value("Video codec")).toBe("h264")
    expect(value("Audio codec")).toBe("aac")
    expect(screen.queryByText("ISO")).toBeNull()
  })
})
