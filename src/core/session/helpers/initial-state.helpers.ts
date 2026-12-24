import { NO_FILTER, NO_PINNED } from "../constants/index.ts"
import type { SessionState } from "../types/index.ts"

/**
 * The state of a session with no project open.
 * @returns A fresh state (its maps and sets are not shared).
 */
export const initialState = (): SessionState => ({
  photos: [],
  currentIndex: 0,
  navEpoch: 0,
  navDirection: "forward",
  folders: [],
  sortedPhotos: {},
  isLoading: false,
  error: null,
  moveMode: "copy", // DEFAULT: COPY
  operations: [],
  undoStack: [],
  projectName: null,
  projectId: null,
  filter: NO_FILTER,
  pinned: NO_PINNED,
  rawPreviewUrls: new Map(),
  rawThumbUrls: new Map(),
  isDecodingRaw: false,
  rawRetryTick: 0,
  rawFailedKeys: new Set(),
  rawUnsupportedKeys: new Set(),
  metadataByKey: new Map(),
  selectedKeys: new Set(),
  externalChange: false,
  sortingKeys: new Set(),
  catalogAmbiguities: [],
  marksByPath: new Map(),
  movedPaths: {},
  catalogWritable: true,
  catalogDamage: null,
  collectionPlan: null
})
