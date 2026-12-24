// The shapes of the session ("Sesi project"): its state (plain data). The session says things with codes (see
// `ports/notice`), never with words.
import type { PhotoMetadata } from "../../media/index.ts"
import type { MoveMode, PhotoFile, SortFolder, SortOperation, SortedMapping } from "../../project/index.ts"
import type { Ambiguity, Marks } from "../../catalog/index.ts"
import type { CollectionPlan } from "../../collections/index.ts"
import type { NoticeParams } from "../../ports/index.ts"
import type { CatalogFilter } from "./filter.types.ts"
import type { NavDirection } from "./window.types.ts"

/** One sorted photo of an undoable action. */
export interface UndoItem {
  photoKey: string
  photoName: string
  /** The actual name written to the target (may differ on collision). */
  createdName: string
  folderId: string
  mode: MoveMode
}

/** One undoable action: a single sort, a batch sort, or a reject (1..N files). */
export interface UndoEntry {
  items: UndoItem[]
  /** Index to return to after the action is undone. */
  anchorIndex: number
}

/** The damaged shared catalog: whether a valid backup can restore it, and whether its banner was closed. */
export interface CatalogDamage {
  backup: boolean
  hidden: boolean
}

/**
 * The error the session shows: an i18n key with its values, which the UI translates. `text` is set instead (with an
 * empty `code`) for the message of an unexpected failure, which is shown as it is.
 */
export interface SessionError {
  code: string
  params?: NoticeParams
  text?: string
}

/** Everything the UI shows about the open project. Immutable: a change makes a new object. */
export interface SessionState {
  photos: PhotoFile[]
  currentIndex: number
  /** Counts the moves of `currentIndex`: work started for an older value is stale. */
  navEpoch: number
  /** Which way the user is stepping (see `helpers/window.helpers.ts`): the preparation window leans that way. */
  navDirection: NavDirection
  folders: SortFolder[]
  sortedPhotos: SortedMapping
  isLoading: boolean
  error: SessionError | null
  moveMode: MoveMode
  operations: SortOperation[]
  undoStack: UndoEntry[]
  projectName: string | null
  projectId: string | null
  /** The view filter, kept per project. */
  filter: CatalogFilter
  /** Photos that left the filter because they were just marked: they stay in view until the user moves on. */
  pinned: ReadonlySet<string>
  rawPreviewUrls: Map<string, string>
  /** Small RAW previews for the filmstrip/grid thumbnails. */
  rawThumbUrls: Map<string, string>
  isDecodingRaw: boolean
  /** Counts the "retry" of a failed RAW preview (the decode runs again when it changes). */
  rawRetryTick: number
  /** RAW photos whose preview could not be decoded (offered a retry). */
  rawFailedKeys: ReadonlySet<string>
  /** Failed because this device has no decoder for the picture. */
  rawUnsupportedKeys: ReadonlySet<string>
  metadataByKey: Map<string, PhotoMetadata>
  selectedKeys: Set<string>
  /** The project database was changed outside NATA while NATA had unsaved changes. */
  externalChange: boolean
  /** Keys of photos whose copy/move is in flight. */
  sortingKeys: ReadonlySet<string>
  catalogAmbiguities: Ambiguity[]
  /** Marks by catalog path (relative to the project folder), so a root file and a same-named file in a folder differ. */
  marksByPath: ReadonlyMap<string, Marks>
  /** Where a cut put a photo now (`Folder/name`), by photo key; the others are at the root under their name. */
  movedPaths: Readonly<Record<string, string>>
  catalogWritable: boolean
  catalogDamage: CatalogDamage | null
  /** Another app changed the folder collections: what applying them does to the disk (a required confirmation). */
  collectionPlan: CollectionPlan | null
}
