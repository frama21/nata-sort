import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { NataMark, NataWordmark } from "@/shared/components/brand/NataMark"
import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"
import { ShortcutHelp } from "@/shared/components/ui/shortcut-help"

describe("NataMark", () => {
  it("is a decorative mark that takes a class", () => {
    const { container } = render(<NataMark className="boot-mark" />)
    const svg = container.querySelector("svg")!
    expect(svg).toHaveAttribute("aria-hidden", "true")
    expect(svg.getAttribute("class")).toBe("boot-mark")
    expect(svg.querySelectorAll("path")).toHaveLength(2)
  })

  it("the wordmark is drawn as eight outlines in the current colour", () => {
    const { container } = render(<NataWordmark className="word" />)
    const svg = container.querySelector("svg")!
    expect(svg).toHaveAttribute("aria-hidden", "true")
    expect(svg.getAttribute("class")).toBe("word")
    const paths = svg.querySelectorAll("path")
    expect(paths).toHaveLength(8)
    for (const path of paths) expect(path).toHaveAttribute("fill", "currentColor")
  })
})

describe("ShortcutHelp guide heading", () => {
  const groups = [{ title: "Sort", items: [{ keys: ["A"], label: "Keep" }] }]

  it("shows a title and a hint above the groups, and names the section by the title", () => {
    render(<ShortcutHelp groups={groups} title="Shortcuts" hint="Single keys work in the editor." />)
    expect(screen.getByRole("region", { name: "Shortcuts" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Shortcuts" })).toBeInTheDocument()
    expect(screen.getByText("Single keys work in the editor.")).toBeInTheDocument()
  })

  it("with neither it has no header and falls back to the default name", () => {
    render(<ShortcutHelp groups={groups} />)
    expect(screen.getByRole("region", { name: "Keyboard shortcuts" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull()
  })

  it("a hint alone is enough for a header", () => {
    render(<ShortcutHelp groups={groups} hint="Only a hint" />)
    expect(screen.getByText("Only a hint")).toBeInTheDocument()
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull()
  })

  it("the legend adds its trailing item", () => {
    render(<ShortcutHelp items={[{ keys: ["A"], label: "Keep" }]} trailing={<button>Hide</button>} />)
    const legend = screen.getByRole("group", { name: "Main shortcuts" })
    expect(within(legend).getByRole("button", { name: "Hide" })).toBeInTheDocument()
  })
})

describe("DropdownMenu triggers", () => {
  it("a text trigger shows its text with a chevron and opens the same menu", async () => {
    const onSelect = vi.fn()
    render(<DropdownMenu label="Sort" text="Sort by" items={[{ label: "Name", kbd: "N", onSelect }]} />)
    const trigger = screen.getByRole("button", { name: "Sort by" })
    expect(trigger).toHaveAttribute("data-variant", "tonal")
    await userEvent.click(trigger)
    const item = await screen.findByRole("menuitem", { name: /Name/ })
    expect(item).toHaveTextContent("N")
    await userEvent.click(item)
    expect(onSelect).toHaveBeenCalledOnce()
  })

  it("takes a custom trigger element, or a custom icon on the default one", async () => {
    const { unmount } = render(
      <DropdownMenu label="More" trigger={<button>Mine</button>} items={[{ label: "One", onSelect: () => {} }]} />
    )
    await userEvent.click(screen.getByRole("button", { name: "Mine" }))
    expect(await screen.findByRole("menuitem", { name: "One" })).toBeInTheDocument()
    unmount()

    render(
      <DropdownMenu
        label="More"
        icon={<i data-testid="icon" />}
        side="top"
        items={[{ label: "One", icon: <i data-testid="item-icon" />, onSelect: () => {} }]}
      />
    )
    expect(screen.getByRole("button", { name: "More" })).toContainElement(screen.getByTestId("icon"))
    await userEvent.click(screen.getByRole("button", { name: "More" }))
    expect(await screen.findByTestId("item-icon")).toBeInTheDocument()
  })
})
