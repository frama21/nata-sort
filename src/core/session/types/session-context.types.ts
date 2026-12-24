import type { PhotoMetadata } from "../../media/index.ts"
import type { FolderPort } from "../../ports/index.ts"
import type { SortFolder } from "../../project/index.ts"
import type { CollectionSnapshot } from "../../collections/index.ts"
import type { SessionEvent } from "./session-events.types.ts"
import type { SessionState } from "./session-state.types.ts"
import type { Store } from "./store.types.ts"

/** What the session keeps besides its state: work in flight, queues, guards. Shared by the services of one session. */
export interface SessionRuntime {
  rootHandle: FolderPort | null
  folderDirHandles: Map<string, FolderPort>
  /** Keys of photos whose copy/move is in flight. */
  sortingSet: Set<string>
  undoing: boolean
  catalogNoticeShown: boolean
  /** What NATA last wrote of each folder collection in the shared catalog. */
  snapshots: Record<string, CollectionSnapshot>
  /** Whether the collections may be written now (not before another app's changes were looked at). */
  collectionsReady: boolean
  /** A folder-collection write is in flight: the catalog then changes by NATA's own hand. */
  collectionRunning: boolean
  removedCollections: Set<string>
  dropPaths: Set<string>
  /** The folders as the collections see them: follows `state.folders`, but is set by hand while changes are applied. */
  foldersNow: SortFolder[]
  catalogMoves: Promise<unknown>
  /** Starts the folder collections once the catalog ambiguities are answered or deferred. */
  collectionStart: (() => Promise<void>) | null
  /** Anchor index for shift-click range selection. */
  selectionAnchor: number | null
  /** What an in-place reload keeps: the photo in view and the selection. */
  keepView: { key: string | undefined; selected: ReadonlySet<string> } | null
  collectionTimer: ReturnType<typeof setTimeout> | undefined
  rawDecodeQueue: Set<string>
  rawPreviewKeys: Set<string>
  failedRawDecodes: Set<string>
  /** RAW photos whose embedded preview was tried (with or without a result). */
  rawEmbeddedDone: Set<string>
  /** RAW photos whose preview is not sharp (or missing): a full decode may improve them. */
  rawSoft: Set<string>
  /** RAW photos whose full decode was started, so it runs at most once. */
  rawFullKeys: Set<string>
  /** RAW photos whose embedded preview is being decoded right now (the photo in view and one neighbour at most). */
  rawInFlight: Set<string>
  rawThumbKeys: Set<string>
  rawThumbQueue: Set<string>
  /** Counts the clears of the thumbnails (close, reopen): a decode started before one is stale. */
  rawThumbEpoch: number
  /** Keys of the photos the gallery shows: their thumbnails are decoded first. */
  rawThumbsInView: ReadonlySet<string>
  metaQueue: Set<string>
  /** RAW files whose real (libraw) dimensions have already been resolved, so the lazy deep-dims pass runs at most once. */
  rawDimsDone: Set<string>
  metadataCache: Record<string, PhotoMetadata>
}

/** What every service of a session shares: the state, the events, and the runtime. */
export interface SessionContext {
  get: Store<SessionState>["get"]
  set: Store<SessionState>["set"]
  watch: Store<SessionState>["watch"]
  /** Tells the app something the platform does (haptics, revoking a URL). */
  emit: (event: SessionEvent) => void
  rt: SessionRuntime
}
