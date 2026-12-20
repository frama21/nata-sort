import { useRef, type MouseEvent, type PointerEvent } from "react"

import { LONG_PRESS_MS } from "../constants"
import type { UseLongPressOptions } from "../types"

/**
 * The pointer handling of the "open" button. A click opens the photo (Shift selects a range, Ctrl or ⌘ toggles); on
 * touch a long press selects too (an extra path next to the check button), and the tap that ends it does not open.
 * @returns The handlers for the button.
 */
export const useLongPress = ({ index, onOpen, onSelect }: UseLongPressOptions) => {
  const pressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pointerType = useRef("mouse")
  const longPressed = useRef(false)
  const cancelPress = () => clearTimeout(pressTimer.current)
  const onPointerDown = (e: PointerEvent) => {
    pointerType.current = e.pointerType
    longPressed.current = false
    if (e.pointerType !== "touch") return
    pressTimer.current = setTimeout(() => {
      longPressed.current = true
      onSelect(index, "toggle")
    }, LONG_PRESS_MS)
  }
  const onClick = (e: MouseEvent) => {
    if (longPressed.current) {
      longPressed.current = false
      return
    }
    if (e.shiftKey) onSelect(index, "range")
    else if (e.ctrlKey || e.metaKey) onSelect(index, "toggle")
    else onOpen(index)
  }
  return {
    onPointerDown,
    onPointerUp: cancelPress,
    onPointerLeave: cancelPress,
    onPointerCancel: cancelPress,
    onContextMenu: (e: MouseEvent) => pointerType.current === "touch" && e.preventDefault(),
    onClick
  }
}
