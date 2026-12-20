import type { ReactNode } from "react"

import type { FileSystemHook } from "@/shared/types/file-system.types"

import type { EditorLayout, EditorModel, PhotoWindow } from "./editor-view.types"

/** What the parts of the canvas read: the session, the layout and what was derived from the session. */
export interface EditorPartProps {
  fs: FileSystemHook
  layout: EditorLayout
  model: EditorModel
}

export interface SingleViewerProps extends EditorPartProps {
  photoWindow: PhotoWindow
}

export interface FoldersPanelProps {
  fs: FileSystemHook
  model: EditorModel
  /** The catalog panel sits under the folders from 720 px up. */
  isMid: boolean
}

export interface InfoPanelProps {
  fs: FileSystemHook
  model: EditorModel
}

export interface NoMatchStateProps {
  onReset: () => void
}

export interface FilmstripToggleProps {
  open: boolean
  zoomed: boolean
  onToggle: () => void
}

export interface PhoneSheetsProps {
  foldersOpen: boolean
  onFoldersOpenChange: (open: boolean) => void
  detailsOpen: boolean
  onDetailsOpenChange: (open: boolean) => void
  foldersPanel: ReactNode
  infoPanel: ReactNode
}
