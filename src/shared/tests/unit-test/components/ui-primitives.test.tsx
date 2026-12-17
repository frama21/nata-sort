import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"
import { createRef } from "react"

import { AccordionSection } from "@/shared/components/ui/accordion"
import { ActionBar, ActionBarItem } from "@/shared/components/ui/action-bar"
import { Badge } from "@/shared/components/ui/badge"
import { Banner } from "@/shared/components/ui/banner"
import { Button } from "@/shared/components/ui/button"
import { CanvasToolbar } from "@/shared/components/ui/canvas-toolbar"
import { EmptyState } from "@/shared/components/ui/empty-state"
import { Input } from "@/shared/components/ui/input"
import { Kbd } from "@/shared/components/ui/kbd"
import { PanelSection } from "@/shared/components/ui/panel-section"
import { Progress } from "@/shared/components/ui/progress"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { SelectionBar } from "@/shared/components/ui/selection-bar"
import { SelectionMark } from "@/shared/components/ui/selection-mark"
import { Spinner } from "@/shared/components/ui/spinner"
import { Switch } from "@/shared/components/ui/switch"
import { TooltipProvider, WithTooltip } from "@/shared/components/ui/tooltip"

describe("AccordionSection", () => {
  it("folds its content behind a button and shows the summary only while closed", async () => {
    const user = userEvent.setup()
    render(
      <AccordionSection title="Advanced" summary="3 options">
        <p>Inside</p>
      </AccordionSection>
    )
    const head = screen.getByRole("button", { name: /Advanced/ })
    expect(head).toHaveAttribute("aria-expanded", "false")
    expect(screen.getByText("3 options")).toBeInTheDocument()
    expect(screen.getByText("Inside").parentElement!.hidden).toBe(true)

    await user.click(head)
    expect(head).toHaveAttribute("aria-expanded", "true")
    expect(screen.queryByText("3 options")).toBeNull()
    expect(screen.getByText("Inside")).toBeVisible()
    expect(head).toHaveAttribute("aria-controls", screen.getByText("Inside").parentElement!.id)
  })

  it("can start open and drop its side padding when flush", () => {
    render(
      <AccordionSection title="Open one" defaultOpen flush>
        <p>Body</p>
      </AccordionSection>
    )
    expect(screen.getByRole("button", { name: "Open one" })).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByRole("button", { name: "Open one" }).className).toContain("px-0")
    expect(screen.getByText("Body").parentElement!.className).not.toContain("px-4")
  })
})

describe("ActionBar", () => {
  it("is a named navigation of equal actions with at most one primary", async () => {
    const onClick = vi.fn()
    render(
      <ActionBar label="Actions" className="extra">
        <ActionBarItem icon={<svg />} label="Undo" onClick={onClick} />
        <ActionBarItem icon={<svg />} label="Sort" primary />
      </ActionBar>
    )
    const bar = screen.getByRole("navigation", { name: "Actions" })
    expect(bar.className).toContain("extra")
    await userEvent.click(screen.getByRole("button", { name: "Undo" }))
    expect(onClick).toHaveBeenCalledOnce()
    expect(screen.getByRole("button", { name: "Sort" })).toHaveAttribute("data-primary", "true")
    expect(screen.getByRole("button", { name: "Undo" })).not.toHaveAttribute("data-primary")
  })
})

describe("Badge", () => {
  it("is neutral by default, accent on request, and can carry a status dot", () => {
    const { rerender } = render(<Badge>Plain</Badge>)
    expect(screen.getByText("Plain")).toHaveAttribute("data-tone", "neutral")
    expect(screen.getByText("Plain").className).toContain("bg-surface-hover")

    rerender(
      <Badge tone="accent" dot="warning">
        Soon
      </Badge>
    )
    expect(screen.getByText("Soon").className).toContain("bg-accent-soft")
    expect(screen.getByText("Soon").className).toContain("before:bg-warning")
  })

  it("is filled with a folder colour and its own text colour", () => {
    render(<Badge folder="bg-folder-3">Keep</Badge>)
    const badge = screen.getByText("Keep")
    expect(badge.className).toContain("bg-folder-3")
    expect(badge.className).toContain("text-on-folder")
    expect(badge.className).not.toContain("bg-surface-hover")
    expect(badge.getAttribute("style")).toBeNull()
  })

  it("is filled with a custom folder colour inline, text black or white", () => {
    render(
      <Badge folder="#fafafa" style={{ maxWidth: 10 }}>
        Mine
      </Badge>
    )
    const badge = screen.getByText("Mine")
    expect(badge).toHaveStyle({ backgroundColor: "#fafafa", color: "#000000", maxWidth: "10px" })
    expect(badge.className).not.toContain("bg-surface-hover")
  })
})

describe("Banner", () => {
  it("announces an info banner as a status with its text and action", () => {
    render(
      <Banner title="Update" action={<button>Reload</button>}>
        A new version
      </Banner>
    )
    const banner = screen.getByRole("status")
    expect(banner).toHaveTextContent("Update")
    expect(banner).toHaveTextContent("A new version")
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument()
    expect(banner.className).toContain("border-border")
  })

  it.each([
    ["success", "border-success"],
    ["warning", "border-warning"]
  ] as const)("a %s banner has a coloured border, not only an icon", (tone, border) => {
    render(<Banner tone={tone} title="Done" />)
    expect(screen.getByRole("status").className).toContain(border)
  })

  it("a danger banner is an alert with a danger border and no body or action when none is given", () => {
    render(<Banner tone="danger" title="Failed" />)
    const alert = screen.getByRole("alert")
    expect(alert.className).toContain("border-destructive")
    expect(alert).toHaveTextContent("Failed")
    expect(alert.querySelector(".text-xs")).toBeNull()
  })
})

describe("Button", () => {
  it("renders prepend and append icons around its text and passes clicks on", async () => {
    const onClick = vi.fn()
    render(
      <Button prependIcon={<i data-testid="pre" />} appendIcon={<i data-testid="app" />} onClick={onClick}>
        Open
      </Button>
    )
    const button = screen.getByRole("button", { name: "Open" })
    expect(button).toHaveAttribute("data-variant", "outlined")
    expect(button).toContainElement(screen.getByTestId("pre"))
    expect(button).toContainElement(screen.getByTestId("app"))
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it("while loading is busy, hides its text and ignores clicks", async () => {
    const onClick = vi.fn()
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>
    )
    const button = screen.getByRole("button")
    expect(button).toHaveAttribute("aria-busy", "true")
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
    expect(screen.getByText("Save").className).toContain("invisible")
  })

  it("an icon button is named by its label", () => {
    render(
      <Button icon label="Zoom" variant="text">
        <svg />
      </Button>
    )
    expect(screen.getByRole("button", { name: "Zoom" })).toBeInTheDocument()
  })
})

describe("CanvasToolbar", () => {
  const renderToolbar = (canZoomOut = true) => {
    const fns = { onZoomOut: vi.fn(), onZoomIn: vi.fn(), onFit: vi.fn() }
    render(
      <CanvasToolbar
        zoomPercent={150}
        zoomOutLabel="Zoom out"
        zoomInLabel="Zoom in"
        fitLabel="Fit"
        canZoomOut={canZoomOut}
        {...fns}
      />
    )
    return fns
  }

  it("shows the zoom and runs each tool", async () => {
    const { onZoomOut, onZoomIn, onFit } = renderToolbar()
    const user = userEvent.setup()
    expect(screen.getByRole("toolbar", { name: "Zoom in" })).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: "Fit" })[0]).toHaveTextContent("150%")
    await user.click(screen.getByRole("button", { name: "Zoom out" }))
    await user.click(screen.getByRole("button", { name: "Zoom in" }))
    for (const button of screen.getAllByRole("button", { name: "Fit" })) await user.click(button)
    expect(onZoomOut).toHaveBeenCalledOnce()
    expect(onZoomIn).toHaveBeenCalledOnce()
    expect(onFit).toHaveBeenCalledTimes(2)
  })

  it("disables zoom out at the limit", () => {
    renderToolbar(false)
    expect(screen.getByRole("button", { name: "Zoom out" })).toBeDisabled()
  })

  it("keeps pointer gestures from reaching the canvas behind it", () => {
    const behind = vi.fn()
    render(
      <div onMouseDown={behind} onTouchStart={behind} onDoubleClick={behind}>
        <CanvasToolbar
          zoomPercent={100}
          zoomOutLabel="Zoom out"
          zoomInLabel="Zoom in"
          fitLabel="Fit"
          canZoomOut
          onZoomOut={() => {}}
          onZoomIn={() => {}}
          onFit={() => {}}
        />
      </div>
    )
    const toolbar = screen.getByRole("toolbar")
    fireEvent.mouseDown(toolbar)
    fireEvent.touchStart(toolbar)
    fireEvent.doubleClick(toolbar)
    expect(behind).not.toHaveBeenCalled()
    fireEvent.mouseDown(toolbar.parentElement!)
    expect(behind).toHaveBeenCalledOnce()
  })
})

describe("EmptyState", () => {
  it("names the state, explains it and offers one action", () => {
    render(
      <EmptyState icon={<svg />} title="No photos" action={<button>Open folder</button>}>
        Pick a folder to start.
      </EmptyState>
    )
    expect(screen.getByRole("heading", { name: "No photos" })).toBeInTheDocument()
    expect(screen.getByText("Pick a folder to start.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Open folder" })).toBeInTheDocument()
  })

  it("is an alert for a failure and drops the sentence when there is none", () => {
    render(<EmptyState icon={<svg />} title="Failed" role="alert" className="h-full" />)
    const state = screen.getByRole("alert")
    expect(state.className).toContain("h-full")
    expect(state.querySelector("p")).toBeNull()
  })
})

describe("Input", () => {
  it("ties its label and hint to the field", () => {
    render(<Input label="Name" hint="Letters only" defaultValue="x" />)
    const field = screen.getByLabelText("Name")
    expect(field).toHaveAccessibleDescription("Letters only")
    expect(field).not.toHaveAttribute("aria-invalid")
  })

  it("an error replaces the hint, is announced and marks the box invalid", () => {
    render(<Input label="Name" hint="Letters only" error="Too short" />)
    expect(screen.getByRole("alert")).toHaveTextContent("Too short")
    expect(screen.queryByText("Letters only")).toBeNull()
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Too short")
    expect(document.querySelector('[data-slot="input-box"]')).toHaveAttribute("data-invalid", "true")
  })

  it("keeps a given id, forwards typing and can be disabled", async () => {
    const onChange = vi.fn()
    const { rerender } = render(<Input id="mine" label="Name" onChange={onChange} />)
    expect(screen.getByLabelText("Name").id).toBe("mine")
    await userEvent.type(screen.getByLabelText("Name"), "ab")
    expect(onChange).toHaveBeenCalledTimes(2)

    rerender(<Input id="mine" label="Name" disabled />)
    expect(screen.getByLabelText("Name")).toBeDisabled()
  })

  it("draws the four markers, and a spinner in place of the right inner one while loading", () => {
    const icons = {
      prependIcon: <i data-testid="a" />,
      prependInnerIcon: <i data-testid="b" />,
      appendInnerIcon: <i data-testid="c" />,
      appendIcon: <i data-testid="d" />
    }
    const { rerender } = render(<Input aria-label="Folder" {...icons} />)
    for (const id of ["a", "b", "c", "d"]) expect(screen.getByTestId(id)).toBeInTheDocument()
    expect(screen.queryByRole("status")).toBeNull()

    rerender(<Input aria-label="Folder" {...icons} loading />)
    expect(screen.queryByTestId("c")).toBeNull()
    expect(screen.getByRole("status", { name: "Loading…", hidden: true })).toBeInTheDocument()
    expect(screen.getByRole("textbox")).toHaveAttribute("aria-busy", "true")
  })
})

describe("Kbd", () => {
  it("is a key cap", () => {
    render(<Kbd className="mine">Esc</Kbd>)
    const key = screen.getByText("Esc")
    expect(key.tagName).toBe("KBD")
    expect(key.className).toContain("mine")
  })
})

describe("PanelSection", () => {
  it("is a named section with icon, subtitle, trailing item and content", () => {
    render(
      <PanelSection title="Info" icon={<i data-testid="icon" />} subtitle="3 files" trailing={<b>3</b>}>
        <p>Body</p>
      </PanelSection>
    )
    const section = screen.getByRole("region", { name: "Info" })
    expect(section).toHaveTextContent("3 files")
    expect(section).toContainElement(screen.getByTestId("icon"))
    expect(section).toContainElement(screen.getByText("3", { selector: "b" }))
    expect(section).toContainElement(screen.getByText("Body"))
  })

  it("leaves out what it was not given", () => {
    render(<PanelSection title="Bare" />)
    const section = screen.getByRole("region", { name: "Bare" })
    expect(section.querySelector("[aria-hidden]")).toBeNull()
    expect(section.querySelector("header + div")).toBeNull()
    expect(section.querySelector(".truncate")).toBeNull()
  })
})

describe("Progress", () => {
  it("shows the label and a rounded percentage on a progress bar", () => {
    render(<Progress label="Sorting" value={41.6} className="mine" />)
    const bar = screen.getByRole("progressbar", { name: "Sorting" })
    expect(bar).toHaveAttribute("aria-valuenow", "42")
    expect(screen.getByText("42%")).toBeInTheDocument()
    expect(bar.firstElementChild).toHaveStyle({ transform: "scaleX(0.42)" })
    expect(document.querySelector('[data-slot="progress"]')!.className).toContain("mine")
  })

  it.each([
    [-5, "0"],
    [250, "100"]
  ])("keeps %d between 0 and 100", (value, shown) => {
    render(<Progress label="Sorting" value={value} />)
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", shown)
  })
})

describe("ScrollArea", () => {
  it("scrolls vertically by default and hands out the scrolling element", () => {
    const viewportRef = createRef<HTMLDivElement>()
    render(
      <ScrollArea viewportRef={viewportRef} viewportClassName="viewport-extra" className="outer" id="area">
        <p>Content</p>
      </ScrollArea>
    )
    const viewport = viewportRef.current!
    expect(viewport.dataset.slot).toBe("scroll-area-viewport")
    expect(viewport.className).toContain("overflow-y-auto")
    expect(viewport.className).toContain("viewport-extra")
    expect(viewport).toContainElement(screen.getByText("Content"))
    expect(document.getElementById("area")!.className).toContain("outer")
  })

  it("scrolls sideways when horizontal", () => {
    render(
      <ScrollArea orientation="horizontal">
        <p>Wide</p>
      </ScrollArea>
    )
    expect(screen.getByText("Wide").parentElement!.className).toContain("overflow-x-auto")
  })
})

describe("SelectionBar", () => {
  it("counts the selection, holds the actions and clears with the x button", async () => {
    const onClear = vi.fn()
    render(
      <SelectionBar countLabel="3 selected" clearLabel="Clear selection" onClear={onClear}>
        <button>Move</button>
      </SelectionBar>
    )
    expect(screen.getByRole("region", { name: "3 selected" })).toHaveTextContent("Move")
    await userEvent.click(screen.getByRole("button", { name: "Clear selection" }))
    expect(onClear).toHaveBeenCalledOnce()
  })
})

describe("SelectionMark", () => {
  it("is a decorative corner piece that takes extra classes", () => {
    render(<SelectionMark className="mine" />)
    const mark = document.querySelector('[data-slot="selection-mark"]')!
    expect(mark).toHaveAttribute("aria-hidden", "true")
    expect(mark.className).toContain("mine")
  })
})

describe("Spinner", () => {
  it("is a status named Loading and accepts overrides", () => {
    const { rerender } = render(<Spinner className="mine" />)
    expect(screen.getByRole("status", { name: "Loading…" }).getAttribute("class")).toContain("mine")

    rerender(<Spinner aria-label="Reading" />)
    expect(screen.getByRole("status", { name: "Reading" })).toBeInTheDocument()
  })
})

describe("Switch", () => {
  it("toggles on click and reports the new state", async () => {
    const onCheckedChange = vi.fn()
    render(<Switch aria-label="Reduce motion" onCheckedChange={onCheckedChange} className="mine" />)
    const toggle = screen.getByRole("switch", { name: "Reduce motion" })
    expect(toggle).toHaveAttribute("aria-checked", "false")
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-checked", "true")
    expect(onCheckedChange.mock.calls[0]![0]).toBe(true)
    expect(toggle.className).toContain("mine")
  })
})

describe("Tooltip", () => {
  it("shows the label and shortcut on keyboard focus of its control", async () => {
    render(
      <TooltipProvider>
        <WithTooltip label="Undo" kbd="Ctrl Z" side="bottom" className="mine">
          <button>Go</button>
        </WithTooltip>
      </TooltipProvider>
    )
    const control = screen.getByRole("button", { name: "Go" })
    expect(control.className).toContain("mine")
    await userEvent.tab()
    const tip = await screen.findByText("Undo")
    expect(tip.closest('[data-slot="tooltip"]')).toHaveTextContent("Ctrl Z")
  })

  it("with openOnFocus off it ignores focus and opens on hover only", async () => {
    const user = userEvent.setup()
    render(
      <TooltipProvider>
        <WithTooltip label="Close" openOnFocus={false}>
          <button>Go</button>
        </WithTooltip>
      </TooltipProvider>
    )
    await user.tab()
    expect(screen.queryByText("Close")).toBeNull()
    await user.hover(screen.getByRole("button", { name: "Go" }))
    expect(await screen.findByText("Close", {}, { timeout: 1500 })).toBeInTheDocument()
  })
})
