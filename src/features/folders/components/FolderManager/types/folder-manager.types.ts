import type { MoveMode, SortFolder } from "@/core/project"

export interface FolderManagerProps {
  folders: SortFolder[]
  moveMode: MoveMode
  /** Resolves to true when the folder was created. */
  onAdd: (name: string) => Promise<boolean>
  onRemove: (folderId: string) => Promise<unknown>
  onSetShortcut: (folderId: string, rawKey: string | null) => Promise<void>
  onSetColor: (folderId: string, color: string) => Promise<void>
  /** How many photos each folder holds (by folder id). */
  counts: Record<string, number>
  onAssign: (photoIndex: number, folderId: string) => Promise<void>
  onMoveModeChange: (mode: MoveMode) => void
  currentIndex: number
  canUndo: boolean
  onUndo: () => void
  onJumpUnsorted: () => void
}

export interface MoveModeSectionProps {
  moveMode: MoveMode
  onMoveModeChange: (mode: MoveMode) => void
}

export interface AddFolderFormProps {
  /** The name typed so far. */
  name: string
  /** Why the typed name was rejected, or null. */
  error: string | null
  onNameChange: (name: string) => void
  onAdd: () => void
}

export interface FolderRowProps {
  folder: SortFolder
  /** How many photos the folder holds. */
  count: number
  /** True while the row listens for its next keypress. */
  recording: boolean
  /** True while the row's colour popover is open. */
  colouring: boolean
  /** Sorts the photo being viewed into this folder. */
  onSort: () => void
  onToggleRecording: () => void
  onColouringChange: (open: boolean) => void
  onPickColor: (color: string) => void
  onDelete: () => void
}

/** What `useFolderManager` needs from the panel's props. */
export type FolderManagerOptions = Pick<FolderManagerProps, "folders" | "onAdd" | "onSetShortcut">
