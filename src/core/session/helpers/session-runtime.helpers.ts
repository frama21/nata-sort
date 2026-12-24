import type { SessionRuntime } from "../types/index.ts"

/**
 * Makes the runtime of a session: nothing in flight, every queue empty.
 * @returns The runtime.
 */
export const createRuntime = (): SessionRuntime => ({
  rootHandle: null,
  folderDirHandles: new Map(),
  sortingSet: new Set(),
  undoing: false,
  catalogNoticeShown: false,
  snapshots: {},
  collectionsReady: false,
  collectionRunning: false,
  removedCollections: new Set(),
  dropPaths: new Set(),
  foldersNow: [],
  catalogMoves: Promise.resolve(),
  collectionStart: null,
  selectionAnchor: null,
  keepView: null,
  collectionTimer: undefined,
  rawDecodeQueue: new Set(),
  rawPreviewKeys: new Set(),
  failedRawDecodes: new Set(),
  rawEmbeddedDone: new Set(),
  rawSoft: new Set(),
  rawFullKeys: new Set(),
  rawInFlight: new Set(),
  rawThumbKeys: new Set(),
  rawThumbQueue: new Set(),
  rawThumbEpoch: 0,
  rawThumbsInView: new Set(),
  metaQueue: new Set(),
  rawDimsDone: new Set(),
  metadataCache: {}
})
