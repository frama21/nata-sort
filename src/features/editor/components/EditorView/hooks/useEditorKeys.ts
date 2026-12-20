import { useEffect } from "react"

import { catalogShortcut } from "@/shared/lib/catalog-marks"
import { isInsideModal } from "@/shared/lib/modal"
import type { ViewMode } from "@/shared/stores/view-mode.store"
import type { FileSystemHook } from "@/shared/types/file-system.types"

/**
 * The editor's own keys: in the grid, Ctrl/Cmd+A toggles select-all and Escape clears the selection; the catalog
 * shortcuts (rating, label, flag) work in the viewer, the grid and the filmstrip, never while typing.
 * @param fs - The session controller.
 * @param viewMode - Single or grid.
 */
export const useEditorKeys = (fs: FileSystemHook, viewMode: ViewMode) => {
  // Grid-only shortcuts: Ctrl/Cmd+A toggles select-all, Escape clears selection.
  const { toggleSelectAll, clearSelection } = fs
  useEffect(() => {
    if (viewMode !== "grid") return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const t = e.target as HTMLElement | null
      if (isInsideModal(t)) return
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return
      if ((e.ctrlKey || e.metaKey) && (e.key === "a" || e.key === "A")) {
        e.preventDefault()
        toggleSelectAll()
      } else if (e.key === "Escape") {
        clearSelection()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [viewMode, toggleSelectAll, clearSelection])

  // Catalog shortcuts (rating, label, flag) work in the viewer, the grid and the filmstrip, never while typing.
  const { applyCatalogAction } = fs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const action = catalogShortcut(e)
      if (action) applyCatalogAction(action)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [applyCatalogAction])
}
