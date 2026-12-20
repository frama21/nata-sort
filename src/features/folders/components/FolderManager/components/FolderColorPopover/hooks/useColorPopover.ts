import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import type { Popover } from "@base-ui/react/popover"

import { arrowStep } from "../helpers"
import type { ColorPopoverView } from "../types"

/**
 * The state of the folder colour popover: which pane shows, where focus goes when the pane changes, the arrow-key
 * movement over the grid and the Escape handling (the first Escape leaves the picker, the second closes).
 * @param onOpenChange Called when the popover opens or closes.
 * @returns The refs, the view, and the handlers the popover wires up.
 */
export const useColorPopover = (onOpenChange: (open: boolean) => void) => {
  const anchor = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<ColorPopoverView>("grid")
  const refocus = useRef(false)

  // Focus follows the view: into the picker's area, and back to the custom cell.
  useEffect(() => {
    if (view === "custom") body.current?.querySelector<HTMLElement>('[role="slider"]')?.focus()
    else if (refocus.current) {
      refocus.current = false
      grid.current?.querySelector<HTMLElement>("[data-custom-cell]")?.focus()
    }
  }, [view])

  // Back to the grid; escape drops only what is not committed yet (the picker's live preview, held in its own
  // state), a commit stays.
  const toGrid = () => {
    refocus.current = true
    setView("grid")
  }

  // Arrow keys: left and right step through the circles, up and down jump a row of four.
  const onKeyDown = (e: KeyboardEvent) => {
    const step = arrowStep(e.key)
    if (!step) return
    e.preventDefault()
    const buttons = [...(grid.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])]
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
    buttons[(i + step + buttons.length) % buttons.length]?.focus()
  }

  const handleOpenChange = (next: boolean, details: Popover.Root.ChangeEventDetails) => {
    if (!next && view === "custom" && details.reason === "escape-key") {
      // The first Escape leaves the picker; the second closes.
      details.cancel()
      toGrid()
      return
    }
    if (!next) setView("grid")
    onOpenChange(next)
  }

  return { anchor, body, grid, view, setView, toGrid, onKeyDown, handleOpenChange }
}
