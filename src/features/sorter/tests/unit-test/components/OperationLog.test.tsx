import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "bun:test"

import { OperationLog } from "../../../components/OperationLog"
import type { SortOperation } from "../../../types/sorter.types"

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
    expect(rows.map(r => r.querySelector("p")?.textContent)).toEqual([
      "bad2.jpg Failed",
      "bad.jpg Disk full",
      "move.jpg Moved to Best"
    ])
    expect(screen.queryByText("old.jpg")).toBeNull()
    expect(screen.queryByText("copy.jpg")).toBeNull()
  })

  it("shows a copy with its folder and how long ago it happened", () => {
    render(<OperationLog operations={[op({ timestamp: Date.now() - 2 * 3600_000 })]} />)
    expect(screen.getByRole("listitem")).toHaveTextContent("a.jpg Copied to Keep")
    expect(screen.getByRole("listitem")).toHaveTextContent("2 hours ago")
  })
})
