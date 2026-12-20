import { useState } from "react"
import { useTranslation } from "react-i18next"

import { validateFolderName } from "@/core/folders"
import type { SortFolder } from "@/core/project"
import { validationText } from "@/shared/lib/validation-text"

import type { FolderManagerOptions } from "../types"
import { useShortcutRecorder } from "./useShortcutRecorder"

/**
 * The state of the folder panel: the new-folder field (with its validation), the folder being recorded, the folder
 * waiting for a delete confirmation and the folder whose colour popover is open.
 * @param options The folders and the callbacks the state needs.
 * @returns The state and its handlers.
 */
export const useFolderManager = ({ folders, onAdd, onSetShortcut }: FolderManagerOptions) => {
  const { t } = useTranslation()
  const [newFolderName, setNewFolderName] = useState("")
  // Why the typed name was rejected; shown under the field until the name changes.
  const [nameError, setNameError] = useState<string | null>(null)
  // Folder waiting for the user to confirm its deletion (removing deletes it, and its files, from disk).
  const [removing, setRemoving] = useState<SortFolder | null>(null)
  // Folder whose colour popover is open (it hangs from that row's menu button).
  const [colouringId, setColouringId] = useState<string | null>(null)
  const { recordingId, toggleRecording } = useShortcutRecorder(onSetShortcut)

  const changeName = (name: string) => {
    setNewFolderName(name)
    setNameError(null)
  }

  const handleAdd = async () => {
    const name = newFolderName.trim()
    if (!name) return
    const validation = validateFolderName(name)
    if (!validation.ok) return setNameError(validationText(validation))
    if (folders.some(f => f.name.toLowerCase() === validation.name.toLowerCase())) {
      return setNameError(t("toast.folderExists", { name: validation.name }))
    }
    // Keep what was typed if the folder could not be created, so it can be fixed and retried.
    if (await onAdd(name)) setNewFolderName("")
  }

  return {
    newFolderName,
    nameError,
    changeName,
    handleAdd,
    recordingId,
    toggleRecording,
    removing,
    setRemoving,
    colouringId,
    setColouringId
  }
}
