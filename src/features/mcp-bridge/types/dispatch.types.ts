import type { FileSystemHook } from "@/shared/types/file-system.types"

/** The part of the sorter the bridge may use. */
export type McpHost = Pick<
  FileSystemHook,
  | "projectName"
  | "projectId"
  | "photos"
  | "folders"
  | "sortedPhotos"
  | "catalogMarks"
  | "catalogWritable"
  | "moveMode"
  | "canUndo"
  | "isLoading"
  | "sortingKeys"
  | "collectionPlan"
  | "catalogAmbiguities"
  | "addFolder"
  | "removeFolder"
  | "setMoveMode"
  | "undoLastOperation"
  | "sortPhotosTo"
  | "setMarksOf"
>

/** The parameters of a call (untrusted). */
export type Params = Record<string, unknown>

/** Reports 0..1 for a long call. */
export type Progress = (progress: number, message?: string) => void

/** One tool of the bridge. */
export type Handler = (host: McpHost, p: Params, progress: Progress) => Promise<unknown> | unknown
