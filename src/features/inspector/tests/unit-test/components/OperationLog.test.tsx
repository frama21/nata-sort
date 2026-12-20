import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "bun:test"

import { OperationLog } from "../../../components"
import type { SortOperation } from "@/core/project"

const op = (over: Partial<SortOperation>): SortOperation =>
  ({
    photoName: "a.jpg",
    folderName: "Keep",
    mode: "copy",
    success: true,
    timestamp: Date.now(),
    ...over
  }) as SortOperation

describe("OperationLog", () => {
  it("says so when nothing was sorted yet", () => {
    render(<OperationLog operations={[]} />)
    expect(screen.getByText("Photos you sort will be listed here.")).toBeInTheDocument()
  })

  it("lists the three latest operations, newest first, as copied, moved or failed", () => {
    const now = Date.now()
    render(
      <OperationLog
        operations={[
          op({ photoName: "old.jpg" }),
          op({ photoName: "copy.jpg", timestamp: now - 3 * 3600_000 }),
          op({ photoName: "move.jpg", mode: "cut", folderName: "Best" }),
          op({ photoName: "bad.jpg", success: false, error: "Disk full" }),
          op({ photoName: "bad2.jpg", success: false })
        ]}
      />
    )
    const rows = screen.getAllByRole("listitem")
    expect(rows.map(r => [...r.querySelectorAll("p > span")].map(l => l.textContent))).toEqual([
      ["bad2.jpg", "Failed"],
      ["bad.jpg", "Disk full"],
      ["move.jpg", "to Best"]
    ])
    // The icon names what happened: moved, failed.
    expect(rows.map(r => r.querySelector("[role=img]")?.getAttribute("aria-label"))).toEqual([
      "Failed",
      "Failed",
      "Moved"
    ])
    expect(screen.queryByText("old.jpg")).toBeNull()
    expect(screen.queryByText("copy.jpg")).toBeNull()
  })

  it("shows a copy with its folder and how long ago it happened", () => {
    render(<OperationLog operations={[op({ timestamp: Date.now() - 2 * 3600_000 })]} />)
    const lines = [...screen.getByRole("listitem").querySelectorAll("p > span")].map(l => l.textContent)
    expect(lines).toEqual(["a.jpg", "to Keep"]) // the folder under the name, no verb
    expect(screen.getByRole("img", { name: "Copied" })).toBeInTheDocument()
    expect(screen.getByRole("listitem")).toHaveTextContent("2 hours ago")
  })
})
