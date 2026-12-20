import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { catalogAction } from "@/shared/lib/catalog-marks"
import { addStatus } from "@/shared/stores/status.store"

import { MODIFIER_KEYS } from "../constants"

/**
 * Records a folder's shortcut: while one folder is "listening", the next keypress is captured (in the capture
 * phase, so the app's global sort/navigate handlers never see it), validated and applied, and recording stops.
 * Escape cancels.
 * @param onSetShortcut Applies the recorded key to a folder.
 * @returns The folder id being recorded (or null) and a toggle for a folder's recording.
 */
export const useShortcutRecorder = (onSetShortcut: (folderId: string, rawKey: string | null) => Promise<void>) => {
  const { t } = useTranslation()
  // Folder id currently "listening" for its next keypress, or null.
  const [recordingId, setRecordingId] = useState<string | null>(null)

  useEffect(() => {
    if (!recordingId) return
    const onKey = (e: KeyboardEvent) => {
      // Wait for a real key, not a lone modifier press.
      if (MODIFIER_KEYS.has(e.key)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.key === "Escape") {
        setRecordingId(null)
        return
      }
      // Reject combination keys (Ctrl/Alt/⌘ + key, e.g. Ctrl+P) — Shift is fine
      // since it just produces a different character.
      if (e.ctrlKey || e.altKey || e.metaKey) {
        addStatus({ type: "error", message: t("shortcut.noCombo"), icon: "folder" })
        setRecordingId(null)
        return
      }
      // Shift + a digit is a catalog shortcut (rating, label), whatever symbol the layout gives it.
      if (e.shiftKey && catalogAction(e)) {
        addStatus({
          type: "error",
          message: t("shortcut.reservedUsed", { action: t("reserved.catalog") }),
          icon: "folder"
        })
        setRecordingId(null)
        return
      }
      void onSetShortcut(recordingId, e.key)
      setRecordingId(null)
    }
    window.addEventListener("keydown", onKey, { capture: true })
    return () => window.removeEventListener("keydown", onKey, { capture: true })
  }, [recordingId, onSetShortcut, t])

  const toggleRecording = (folderId: string) => setRecordingId(id => (id === folderId ? null : folderId))
  return { recordingId, toggleRecording }
}
