import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "bun:test"

import { ShortcutHelp } from "@/shared/components/ui/shortcut-help"

describe("ShortcutHelp", () => {
  it("writes a combination as separate keys, a range with 'to' and a pair with 'or'", () => {
    render(
      <ShortcutHelp
        groups={[
          {
            title: "Sort",
            items: [
              { keys: ["Shift", "1"], to: ["5"], label: "Rate" },
              { keys: ["←"], or: ["→"], label: "Previous or next" }
            ]
          }
        ]}
      />
    )
    const rate = screen.getByText("Rate").closest("li")!
    expect([...rate.querySelectorAll("kbd")].map(k => k.textContent)).toEqual(["Shift", "1", "5"])
    expect(within(rate).getByText("to")).toBeInTheDocument()
    const nav = screen.getByText("Previous or next").closest("li")!
    expect(within(nav).getByText("or")).toBeInTheDocument()
  })

  it("shows Mod as Ctrl off a Mac, and groups carry a heading and a description", () => {
    render(
      <ShortcutHelp
        groups={[
          {
            title: "General",
            items: [{ keys: ["Mod", "Z"], label: "Undo", description: "Reverts the last move." }]
          }
        ]}
      />
    )
    expect(screen.getByRole("heading", { name: "General" })).toBeInTheDocument()
    expect(screen.getByText("Ctrl")).toBeInTheDocument()
    expect(screen.getByText("Reverts the last move.")).toBeInTheDocument()
  })

  it("the legend is a compact row where a range reads '1 – 9'", () => {
    render(<ShortcutHelp items={[{ keys: ["1"], to: ["9"], label: "Move to folder" }]} />)
    const legend = screen.getByRole("group")
    expect(legend).toHaveTextContent("1–9Move to folder")
  })
})
