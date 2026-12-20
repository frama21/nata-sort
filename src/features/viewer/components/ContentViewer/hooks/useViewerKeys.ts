import { useCallback, useEffect } from "react"

import { catalogAction } from "@/shared/lib/catalog-marks"
import { isInsideModal } from "@/shared/lib/modal"
import { isReservedShortcutKey } from "@/core/folders"
import type { UseViewerKeysOptions } from "../types"

/** The viewer's keyboard: arrows and Space step, U jumps to the next unsorted photo, Ctrl/Cmd+Z undoes, any other key may be a folder shortcut. */
export const useViewerKeys = ({
  currentIndex,
  onNavigate,
  onAssign,
  onJumpUnsorted,
  onUndo
}: UseViewerKeysOptions) => {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Leave keys alone that a focused widget already handled (e.g. arrow keys
      // in a tab list) or that belong to an open modal dialog.
      if (e.defaultPrevented) return
      // Don't hijack keystrokes while the user is typing in a form field.
      const target = e.target as HTMLElement | null
      if (isInsideModal(target)) return
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return
      }

      // Ignore single-key shortcuts when a non-shift modifier is held so OS/
      // browser chords (Cmd+X, Ctrl+1, …) don't trigger file operations. The
      // Ctrl/Cmd+Z undo is handled explicitly below.
      if ((e.ctrlKey || e.metaKey || e.altKey) && e.key !== "z" && e.key !== "Z") return

      if (e.key === "ArrowRight") onNavigate("next")
      if (e.key === "ArrowLeft") onNavigate("prev")
      // Any non-reserved key (no modifier — combos returned above) may be a
      // customizable folder shortcut; the parent resolves it to a folder and
      // ignores keys not bound to one. Reserved keys (Space, U, arrows, Esc…) are
      // fixed actions, so they're excluded.
      // Catalog keys (Shift + digit, P, X) are handled by the editor, never a folder.
      if (!isReservedShortcutKey(e.key) && !catalogAction(e)) {
        onAssign(currentIndex, e.key.toLowerCase())
      }
      if (e.key === " ") {
        e.preventDefault()
        onNavigate("next")
      }
      if (e.key === "u" || e.key === "U") onJumpUnsorted()
      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) {
        e.preventDefault()
        onUndo()
      }
    },
    [currentIndex, onNavigate, onAssign, onJumpUnsorted, onUndo]
  )

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])
}
