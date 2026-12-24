import { vi } from "bun:test"

import { stubGlobal } from "./globals"

import type { PhotoMetadata } from "@/features/media"
import type { FileSystemHook } from "@/shared/types/file-system.types"
import { NO_FILTER } from "@/core/session"
import type { PhotoFile } from "@/core/project"

type Category = PhotoFile["format"]["category"]

const FORMATS: Record<Category, PhotoFile["format"]> = {
  standard: { extensions: [".jpg"], label: "JPEG", category: "standard", previewable: true },
  raw: { extensions: [".nef"], label: "NEF", category: "raw", previewable: false },
  video: { extensions: [".mp4"], label: "MP4", category: "video", previewable: true },
  vector: { extensions: [".svg"], label: "SVG", category: "vector", previewable: true },
  other: { extensions: [".xyz"], label: "XYZ", category: "other", previewable: false }
}

/** A photo as the sorter lists it, with a real `File` (so object URLs work) and an empty metadata record. */
export const makePhoto = (
  name: string,
  category: Category = "standard",
  metadata: Partial<PhotoMetadata> = {}
): PhotoFile =>
  ({
    id: 0,
    key: name,
    name,
    handle: {} as FileSystemFileHandle,
    file: new File(["x"], name, { lastModified: Date.UTC(2024, 0, 15, 12) }),
    size: 1,
    format: FORMATS[category],
    metadata: {
      fileSize: 2048,
      megapixels: 0,
      isVideo: category === "video",
      dimensions: { width: 0, height: 0 },
      ...metadata
    }
  }) as PhotoFile

/** A session controller where every function is a mock and the data is an empty project; `over` replaces parts. */
export const makeFs = (over: Partial<FileSystemHook> = {}): FileSystemHook => {
  const fs = {
    photos: [],
    currentIndex: 0,
    navEpoch: 0,
    navDirection: "forward",
    folders: [],
    sortedPhotos: {},
    isLoading: false,
    error: null,
    sortingKeys: new Set<string>(),
    moveMode: "copy",
    operations: [],
    rawPreviewUrls: new Map(),
    rawThumbUrls: new Map(),
    isDecodingRaw: false,
    rawFailedKeys: new Set<string>(),
    rawUnsupportedKeys: new Set<string>(),
    metadataByKey: new Map(),
    canUndo: false,
    selectedKeys: new Set<string>(),
    catalogAmbiguities: [],
    catalogMarks: new Map(),
    catalogWritable: true,
    catalogDamage: null,
    collectionPlan: null,
    projectName: null,
    projectId: null,
    externalChange: false,
    filter: NO_FILTER,
    visible: [],
    clearError: vi.fn(),
    resolveCatalogAmbiguity: vi.fn(async () => {}),
    deferCatalogAmbiguities: vi.fn(),
    recoverCatalog: vi.fn(async () => {}),
    dismissCatalogDamage: vi.fn(),
    applyCatalogAction: vi.fn(),
    applyCollectionChanges: vi.fn(async () => {}),
    loadDirectory: vi.fn(async () => {}),
    openRecentProject: vi.fn(async () => {}),
    openDroppedFolder: vi.fn(async () => {}),
    closeProject: vi.fn(),
    renameProject: vi.fn(async () => true),
    addFolder: vi.fn(async () => true),
    removeFolder: vi.fn(async () => true),
    setFolderColor: vi.fn(async () => {}),
    setFolderShortcut: vi.fn(async () => {}),
    assignPhotoToFolder: vi.fn(async () => {}),
    undoLastOperation: vi.fn(async () => true),
    reloadExternal: vi.fn(async () => {}),
    keepMine: vi.fn(async () => {}),
    setFilter: vi.fn(),
    navigatePhoto: vi.fn(),
    goToIndex: vi.fn(),
    jumpToNextUnsorted: vi.fn(),
    recreatePreviewUrl: vi.fn(),
    retryRawDecode: vi.fn(),
    requestFullRaw: vi.fn(),
    setPhotosInView: vi.fn(),
    setMoveMode: vi.fn(),
    toggleSelect: vi.fn(),
    selectOnly: vi.fn(),
    selectRangeTo: vi.fn(),
    clearSelection: vi.fn(),
    toggleSelectAll: vi.fn(),
    batchAssignToFolder: vi.fn(async () => {}),
    getCurrentPhoto: vi.fn(() => null),
    getCurrentFolder: vi.fn(() => null),
    getFolderMeta: vi.fn(() => null),
    getOperationStats: vi.fn(() => ({ success: 0, failed: 0, total: 0 })),
    getRootHandle: vi.fn(() => null),
    ...over
  }
  return fs as unknown as FileSystemHook
}

/** The layout follows the viewport width: 1280 is the wide one, 800 the mid one, null the phone (no media queries). */
export const stubWidth = (px: number | null): void => {
  if (px === null) return
  stubGlobal("matchMedia", (query: string) => {
    const min = Number(/min-width: (\d+)px/.exec(query)?.[1] ?? 0)
    return { matches: px >= min, addEventListener: () => {}, removeEventListener: () => {} }
  })
}
