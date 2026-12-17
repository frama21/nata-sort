import { useState, useCallback, useRef, useEffect, useMemo, type RefObject } from "react"
import debounce from "lodash.debounce"

import {
  isSupportedImage,
  getFileFormatInfo,
  decodeRawImage,
  decodeRawThumbnail,
  extractMetadata,
  parseCaptureDate,
  type PhotoMetadata
} from "@/features/media"
import {
  acceptDbOnDisk,
  dbChangedOutside,
  holdDbAutosave,
  initProjectDatabase,
  updateDatabaseAfterOperation,
  updateDatabaseFolders,
  updateDatabaseMode,
  updateDatabaseMetadata,
  updateDatabaseCollections
} from "../services/project-db.service"
import { getRecentProject, saveRecentProject } from "../services/recent-projects.service"

import type {
  PhotoFile,
  SortFolder,
  SortedMapping,
  MoveMode,
  SortOperation,
  NavigationDirection
} from "../types/sorter.types"

import { useSaveStore } from "@/shared/stores/save.store"
import { addStatus, clearStatus } from "@/shared/stores/status.store"
import { t } from "i18next"
import { haptic } from "@/shared/lib/haptics"
import { validateFolderName } from "../utils/folder-name.utils"
import { dropPhotoUrl, revokeAllPhotoUrls } from "../utils/photo-url.utils"
import {
  applyAssign,
  clearSortFolder,
  moveFileHandle,
  PROJECT_PICKER_OPTIONS,
  type ClearedFolder
} from "../utils/file-ops.utils"
import { reconcileOnOpen, resolveAmbiguity, trackMoves, type Ambiguity } from "../utils/catalog-track.utils"
import { hasValidBackup, readCatalog, recoverCatalog, type CatalogWrite } from "../services/catalog.service"
import {
  applyCollectionPlan,
  planCollectionSync,
  planSize,
  syncFolderCollections,
  type CollectionPlan,
  type CollectionSnapshot
} from "../utils/catalog-collections.utils"
import { NO_MARKS, applyAction, marksOf, type CatalogAction, type Marks } from "@/core/project"
import { loadMarks, writeMarks } from "../utils/catalog-marks.utils"
import {
  NO_FILTER,
  isFiltering,
  loadFilter,
  saveFilter,
  stepVisible,
  visibleIndices,
  type CatalogFilter
} from "@/core/session"
import { releaseCatalogShortcuts, validateShortcut } from "../utils/shortcut.utils"
import {
  FOLDER_COLORS,
  normalizeFolderColor,
  MAX_UNDO,
  METADATA_CONCURRENCY,
  METADATA_PERSIST_DEBOUNCE_MS
} from "../constants/sorter.constants"

interface UndoItem {
  photoKey: string
  photoName: string
  /** The actual name written to the target (may differ on collision). */
  createdName: string
  folderId: string
  mode: MoveMode
}

/** One undoable action: a single sort, a batch sort, or a reject (1..N files). */
interface UndoEntry {
  items: UndoItem[]
  /** Index to return to after the action is undone. */
  anchorIndex: number
}

/**
 * Says once per project why the shared catalog was not changed: a read-only (newer) catalog is an info toast, a
 * failed write an error toast. A damaged catalog has its own banner (see `catalogDamage`), not a toast.
 * @param result What happened to the catalog write or read.
 * @param shown A ref: whether the notice was already shown for this project.
 */
const noticeCatalog = (result: CatalogWrite | "failed" | "none" | "valid", shown: RefObject<boolean>) => {
  const key =
    result === "readonly" ? "toast.catalogReadonly" : result === "failed" ? "toast.catalogWriteFailed" : null
  if (!key || shown.current) return
  shown.current = true
  addStatus({ type: result === "failed" ? "error" : "info", message: t(key), icon: "folder" })
}

const NO_PINNED: ReadonlySet<string> = new Set()

/** How many photos of one assign went through, and how many failed. */
interface AssignResult {
  ok: number
  failed: number
}

/** The app that wrote the catalog, as the user knows it. */
const APP_NAME = { "nata-sort": "NATA", "rona-photo": "RONA", "kala-video": "KALA" } as const

/** The damaged shared catalog: whether a valid backup can restore it, and whether its banner was closed. */
export interface CatalogDamage {
  backup: boolean
  hidden: boolean
}

export interface FileSystemHook {
  photos: PhotoFile[]
  currentIndex: number
  folders: SortFolder[]
  sortedPhotos: SortedMapping
  isLoading: boolean
  error: string | null
  /** Dismisses the current error message. */
  clearError: () => void
  /** Keys of photos whose copy/move is in flight (for busy feedback). */
  sortingKeys: ReadonlySet<string>
  moveMode: MoveMode
  operations: SortOperation[]
  rawPreviewUrls: Map<string, string>
  /** Small RAW previews for the filmstrip/grid thumbnails. */
  rawThumbUrls: Map<string, string>
  isDecodingRaw: boolean
  /** RAW photos whose preview could not be decoded (offered a retry). */
  rawFailedKeys: ReadonlySet<string>
  metadataByKey: Map<string, PhotoMetadata>
  canUndo: boolean
  /** Keys of the currently multi-selected photos. */
  selectedKeys: Set<string>
  /** Catalog entries whose file has several candidates after opening a folder: the user is asked. */
  catalogAmbiguities: Ambiguity[]
  /** Answers the first ambiguity: the chosen candidate's path, or null for "none of these" (it becomes missing). */
  resolveCatalogAmbiguity: (id: string, path: string | null) => Promise<void>
  /** "Decide later": stops asking until the folder is opened again. */
  deferCatalogAmbiguities: () => void
  /** Rating, label and flag from the shared catalog, by photo key; a file without data has no entry. */
  catalogMarks: ReadonlyMap<string, Marks>
  /** False while the shared catalog is read-only or damaged: the marks cannot be changed. */
  catalogWritable: boolean
  /** Set while the shared catalog is damaged (the banner offers the way out); null otherwise. */
  catalogDamage: CatalogDamage | null
  /** Restores the damaged catalog from its backup, or starts a new one; the damaged file is kept aside. */
  recoverCatalog: () => Promise<void>
  /** Hides the damaged-catalog banner for this session (the catalog stays read-only). */
  dismissCatalogDamage: () => void
  /**
   * Changes rating, label or flag of the selected photos (else the current one). The same value again clears it.
   * Shows at once; a catalog that cannot be written never affects sorting.
   */
  applyCatalogAction: (action: CatalogAction) => void
  /**
   * Sets rating, label and/or flag of the given photos to explicit values (no toggling), for the AI agent (MCP).
   * Shows at once; resolves with how the catalog write ended.
   */
  setMarksOf: (keys: readonly string[], patch: Partial<Marks>) => Promise<CatalogWrite | "failed" | "skipped">
  /**
   * Another app changed the folder collections in the shared catalog: what applying them does to the disk. Shown
   * as a required confirmation; declining closes the project.
   */
  collectionPlan: CollectionPlan | null
  /** Applies `collectionPlan` to the disk, then reopens the project. */
  applyCollectionChanges: () => Promise<void>

  /** Name of the open project folder, or null when none is open. */
  projectName: string | null
  /** The open project's id in the recent list (its URL, `/project/:id`); null until it is saved there. */
  projectId: string | null
  loadDirectory: () => Promise<void>
  /** Reopens a folder from the recent-projects list (asks for access again if needed). */
  openRecentProject: (id: string) => Promise<void>
  /**
   * Opens a folder dragged onto the start screen. Pass the promise from `item.getAsFileSystemHandle()`,
   * called inside the drop event (the item is only valid there).
   */
  openDroppedFolder: (handle: Promise<FileSystemHandle | null>) => Promise<void>
  /** Closes the open project and returns to the start screen. Progress is already saved. */
  closeProject: () => void
  /** Resolves to true when the folder was created (false: nothing was created, the reason is shown). */
  addFolder: (name: string) => Promise<boolean>
  /** Resolves to true when the folder was removed (false: the reason is shown). */
  removeFolder: (folderId: string) => Promise<boolean>
  /** Sets a folder's colour (one of `FOLDER_COLORS`) and saves it. */
  setFolderColor: (folderId: string, color: string) => Promise<void>
  /** Set (or clear, with null) a folder's sort-shortcut key, with validation. */
  setFolderShortcut: (folderId: string, rawKey: string | null) => Promise<void>
  assignPhotoToFolder: (photoIndex: number, folderId: string) => Promise<void>
  /** Resolves to true when the last action was undone. */
  undoLastOperation: () => Promise<boolean>
  /**
   * Copies or moves the photos with these keys into a sort folder (one batch, one undo entry) without moving the
   * current photo, for the AI agent (MCP). `onProgress` is called after each photo.
   */
  sortPhotosTo: (
    keys: readonly string[],
    folderId: string,
    mode: MoveMode,
    onProgress?: (done: number, total: number) => void
  ) => Promise<AssignResult>
  /**
   * True while the project database was changed outside NATA and NATA has unsaved changes of its own: the banner
   * "Project changed outside NATA" asks which version to keep. NATA saves nothing on its own meanwhile.
   */
  externalChange: boolean
  /** Banner: take the other version (reload the project in place). */
  reloadExternal: () => Promise<void>
  /** Banner: keep this version; the next save replaces the file on disk. */
  keepMine: () => Promise<void>
  /** The project folder's handle (for the MCP audit log), or null when no project is open. */
  getRootHandle: () => FileSystemDirectoryHandle | null
  /** The view filter (rating, labels, flag, unsorted); it only narrows what is shown. */
  filter: CatalogFilter
  /** Changes the filter; the selection and the current photo move to what stays in view. Saved per project. */
  setFilter: (filter: CatalogFilter) => void
  /** Indices into `photos` of the photos in view: all of them without a filter. */
  visible: number[]
  navigatePhoto: (direction: NavigationDirection) => void
  goToIndex: (index: number) => void
  jumpToNextUnsorted: () => void
  recreatePreviewUrl: (photoKey: string) => void
  /** Retries a RAW preview decode that failed. */
  retryRawDecode: (photoKey: string) => void
  setMoveMode: (mode: MoveMode) => void
  toggleSelect: (photoIndex: number) => void
  /** Selects only this photo (or clears the selection when it is already the only one). */
  selectOnly: (photoIndex: number) => void
  selectRangeTo: (photoIndex: number) => void
  clearSelection: () => void
  toggleSelectAll: () => void
  batchAssignToFolder: (folderId: string) => Promise<void>
  getCurrentPhoto: () => PhotoFile | null
  getCurrentFolder: () => { name: string; color: string } | null
  /** Display metadata (name + color) for a folder id, or null if unknown. */
  getFolderMeta: (folderId: string | undefined) => { name: string; color: string } | null
  getOperationStats: () => { success: number; failed: number; total: number }
}

export const useFileSystem = (): FileSystemHook => {
  // === STATE ===
  const [photos, setPhotos] = useState<PhotoFile[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [folders, setFolders] = useState<SortFolder[]>([])
  const [sortedPhotos, setSortedPhotos] = useState<SortedMapping>({})
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [moveMode, setMoveModeState] = useState<MoveMode>("copy") // DEFAULT: COPY
  const [operations, setOperations] = useState<SortOperation[]>([])
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([])
  const [projectName, setProjectName] = useState<string | null>(null)
  const [projectId, setProjectId] = useState<string | null>(null)
  // The view filter is kept per project; another project's filter is not carried over (render-phase adjustment).
  const [filter, setFilterState] = useState<CatalogFilter>(NO_FILTER)
  const [filterFor, setFilterFor] = useState<string | null>(null)
  /** Photos that left the filter because they were just marked: they stay in view until the user moves on. */
  const [pinned, setPinned] = useState<ReadonlySet<string>>(NO_PINNED)
  if (projectId !== filterFor) {
    setFilterFor(projectId)
    setFilterState(projectId ? loadFilter(projectId) : NO_FILTER)
    setPinned(NO_PINNED)
  }

  // RAW preview state
  const [rawPreviewUrls, setRawPreviewUrls] = useState<Map<string, string>>(new Map())
  const [isDecodingRaw, setIsDecodingRaw] = useState(false)
  const rawDecodeQueueRef = useRef<Set<string>>(new Set())
  const rawPreviewKeysRef = useRef<Set<string>>(new Set())
  const failedRawDecodesRef = useRef<Set<string>>(new Set())
  const [rawRetryTick, setRawRetryTick] = useState(0)
  const [rawFailedKeys, setRawFailedKeys] = useState<ReadonlySet<string>>(new Set())

  // RAW thumbnails (filmstrip/grid) — small, decoded in the background.
  const [rawThumbUrls, setRawThumbUrls] = useState<Map<string, string>>(new Map())
  const rawThumbKeysRef = useRef<Set<string>>(new Set())
  const rawThumbQueueRef = useRef<Set<string>>(new Set())

  // Lazily-extracted metadata, keyed by stable file key.
  const [metadataByKey, setMetadataByKey] = useState<Map<string, PhotoMetadata>>(new Map())
  const metaQueueRef = useRef<Set<string>>(new Set())
  // RAW files whose real (libraw) dimensions have already been resolved, so the
  // lazy deep-dims pass runs at most once per file.
  const rawDimsDoneRef = useRef<Set<string>>(new Set())
  const metadataCacheRef = useRef<Record<string, PhotoMetadata>>({})

  // Multi-select (ephemeral).
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())

  // The project database was changed outside NATA while NATA had unsaved changes (see `externalChange`).
  const [externalChange, setExternalChange] = useState(false)
  const externalChangeRef = useRef(false)
  useEffect(() => {
    externalChangeRef.current = externalChange
  })
  /** What an in-place reload keeps: the photo in view and the selection. */
  const keepViewRef = useRef<{ key: string | undefined; selected: ReadonlySet<string> } | null>(null)
  const viewRef = useRef({ photos, currentIndex, selectedKeys })
  useEffect(() => {
    viewRef.current = { photos, currentIndex, selectedKeys }
  })

  // === REFS ===
  const rootDirHandleRef = useRef<FileSystemDirectoryHandle | null>(null)
  const folderDirHandlesRef = useRef<Map<string, FileSystemDirectoryHandle>>(new Map())
  /** Keys of photos whose copy/move is in flight. */
  const sortingKeysRef = useRef(new Set<string>())
  const [sortingKeys, setSortingKeys] = useState<ReadonlySet<string>>(new Set())
  const undoingRef = useRef(false)
  const catalogNoticeRef = useRef(false)
  const [catalogAmbiguities, setCatalogAmbiguities] = useState<Ambiguity[]>([])
  /** Marks by catalog path (relative to the project folder), so a root file and a same-named file in a folder differ. */
  const [marksByPath, setMarksByPath] = useState<ReadonlyMap<string, Marks>>(new Map())
  /** Where a cut put a photo now (`Folder/name`), by photo key; the others are at the root under their name. */
  const [movedPaths, setMovedPaths] = useState<Readonly<Record<string, string>>>({})
  const [catalogWritable, setCatalogWritable] = useState(true)
  const [catalogDamage, setCatalogDamage] = useState<CatalogDamage | null>(null)
  /** Revision of the shared catalog when this project last read it (to tell when another app wrote). */
  const catalogRevisionRef = useRef(0)
  // Folder collections in the shared catalog (catalog-collections.utils): what NATA last wrote, whether it may write
  // them now (not before another app's changes were looked at), and what the next write removes.
  const [collectionPlan, setCollectionPlan] = useState<CollectionPlan | null>(null)
  const snapshotsRef = useRef<Record<string, CollectionSnapshot>>({})
  const collectionsReadyRef = useRef(false)
  /** A folder-collection write is in flight: the catalog then changes by NATA's own hand. */
  const collectionRunningRef = useRef(false)
  const removedCollectionsRef = useRef(new Set<string>())
  const dropPathsRef = useRef(new Set<string>())
  const foldersRef = useRef<SortFolder[]>([])
  const catalogMovesRef = useRef<Promise<unknown>>(Promise.resolve())
  /** Starts the folder collections once the catalog ambiguities are answered or deferred. */
  const collectionStartRef = useRef<(() => Promise<void>) | null>(null)
  // Anchor index for shift-click range selection.
  const selectionAnchorRef = useRef<number | null>(null)

  // === BLOB URL LIFECYCLE: revoke to avoid leaking across reloads/unmount ===
  const revokeAllUrls = useCallback(() => {
    revokeAllPhotoUrls()
    setRawPreviewUrls(prev => {
      prev.forEach(url => URL.revokeObjectURL(url))
      return new Map()
    })
    setRawThumbUrls(prev => {
      prev.forEach(url => URL.revokeObjectURL(url))
      return new Map()
    })
    rawPreviewKeysRef.current.clear()
    rawThumbKeysRef.current.clear()
    rawThumbQueueRef.current.clear()
  }, [])

  useEffect(() => {
    // Revoke everything when the hook unmounts.
    return () => revokeAllUrls()
  }, [revokeAllUrls])

  // === DEBOUNCED METADATA PERSIST ===
  // Inputs are passed as arguments (read at call time inside effects), not
  // closed over, so the debounced function never reads a ref during render.
  const persistMetadata = useMemo(
    () =>
      debounce(
        (handle: FileSystemDirectoryHandle, cache: Record<string, PhotoMetadata>) =>
          updateDatabaseMetadata(handle, cache),
        METADATA_PERSIST_DEBOUNCE_MS
      ),
    []
  )

  useEffect(() => {
    // Flush any pending metadata write when the hook unmounts.
    return () => {
      persistMetadata.flush()
    }
  }, [persistMetadata])

  useEffect(() => {
    foldersRef.current = folders
  }, [folders])
  useEffect(() => {
    if (catalogAmbiguities.length > 0 || !collectionStartRef.current) return
    const start = collectionStartRef.current
    collectionStartRef.current = null
    void start()
  }, [catalogAmbiguities])

  // Why the shared catalog was not changed: a toast (read-only, failed write) or, when damaged, the banner.
  const notice = useCallback((result: CatalogWrite | "failed" | "none" | "valid") => {
    noticeCatalog(result, catalogNoticeRef)
    if (result !== "corrupt") return
    const root = rootDirHandleRef.current
    if (!root) return
    setCatalogWritable(false)
    void hasValidBackup(root).then(backup => {
      if (rootDirHandleRef.current === root) setCatalogDamage(prev => ({ backup, hidden: prev?.hidden ?? false }))
    })
  }, [])

  // === FOLDER COLLECTIONS: each sort folder's collection in the shared catalog follows its directory ===
  const runCollectionSync = useCallback(
    async (root: FileSystemDirectoryHandle) => {
      if (!collectionsReadyRef.current || rootDirHandleRef.current !== root) return
      await catalogMovesRef.current // a cut's entry must have its new path before the folder is listed
      const removedIds = [...removedCollectionsRef.current]
      const dropPaths = [...dropPathsRef.current]
      removedCollectionsRef.current.clear()
      dropPathsRef.current.clear()
      const folderRefs = foldersRef.current.flatMap(f =>
        f.dirHandle ? [{ id: f.id, name: f.name, dirHandle: f.dirHandle }] : []
      )
      collectionRunningRef.current = true
      try {
        const { result, snapshots } = await syncFolderCollections(root, folderRefs, { removedIds, dropPaths })
        if (rootDirHandleRef.current !== root) return
        notice(result)
        if (result !== "written") return
        const next = { ...snapshotsRef.current, ...snapshots }
        for (const id of removedIds) delete next[id]
        snapshotsRef.current = next
        await updateDatabaseCollections(root, next)
      } finally {
        collectionRunningRef.current = false
      }
    },
    [notice]
  )
  // Quick sorts in a row are written once.
  const collectionTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cancelCollectionSync = useCallback(() => {
    clearTimeout(collectionTimerRef.current)
    collectionTimerRef.current = undefined
  }, [])
  const scheduleCollectionSync = useCallback(
    (root: FileSystemDirectoryHandle) => {
      clearTimeout(collectionTimerRef.current)
      collectionTimerRef.current = setTimeout(() => {
        collectionTimerRef.current = undefined
        void runCollectionSync(root)
      }, 400)
    },
    [runCollectionSync]
  )
  useEffect(() => cancelCollectionSync, [cancelCollectionSync])

  // === SHARED CATALOG, ON OPEN (and again after a damaged catalog is repaired) ===
  /**
   * Reconciles the catalog with the folder, loads the marks, and starts the folder collections (or asks about another
   * app's changes to them). Never blocks or fails the open.
   * @param dirHandle The project folder.
   * @param sortFolders The sort folders as restored.
   */
  const runCatalogOpenSteps = useCallback(
    (dirHandle: FileSystemDirectoryHandle, sortFolders: SortFolder[]) =>
      reconcileOnOpen(
        dirHandle,
        sortFolders.flatMap(f => (f.dirHandle ? [f.dirHandle] : []))
      )
        .then(r => {
          notice(r.status)
          if (rootDirHandleRef.current !== dirHandle) return
          setCatalogAmbiguities(r.ambiguous)
          setCatalogWritable(r.status !== "readonly" && r.status !== "corrupt")
          if (r.status === "valid" || r.status === "readonly")
            void loadMarks(dirHandle).then(m => rootDirHandleRef.current === dirHandle && setMarksByPath(m))
          if (r.status === "readonly" || r.status === "corrupt") return
          const start = () =>
            readCatalog(dirHandle).then(read => {
              if (rootDirHandleRef.current !== dirHandle) return
              catalogRevisionRef.current = read.catalog?.revision ?? 0
              // Another app's changes to the folder collections are applied (or the project closed) before
              // NATA writes them again; without any, the collections are written from the directories.
              const plan = read.catalog
                ? planCollectionSync(read.catalog, sortFolders, snapshotsRef.current)
                : null
              if (plan && planSize(plan) + plan.renames.length > 0) {
                setCollectionPlan(plan)
                return
              }
              collectionsReadyRef.current = true
              if (sortFolders.length > 0) void runCollectionSync(dirHandle)
            })
          // Which file an entry is decides where the collections' files are: after the ambiguities.
          if (r.ambiguous.length > 0) collectionStartRef.current = start
          else return start()
        })
        .catch(err => console.warn("[Catalog] could not read the catalog:", err)),
    [notice, runCollectionSync]
  )

  /** Repairs a damaged catalog (restore from backup or start anew), then runs the open-time steps again. */
  const recoverDamagedCatalog = useCallback(async () => {
    const root = rootDirHandleRef.current
    if (!root) return
    try {
      const how = await recoverCatalog(root)
      if (rootDirHandleRef.current !== root) return
      setCatalogDamage(null)
      collectionsReadyRef.current = false
      catalogNoticeRef.current = false
      await runCatalogOpenSteps(root, foldersRef.current)
      if (how !== "ok")
        addStatus({
          type: "success",
          message: t(how === "restored" ? "toast.catalogRestored" : "toast.catalogStarted"),
          icon: "folder"
        })
    } catch (err) {
      console.warn("[Catalog] could not repair the catalog:", err)
      addStatus({ type: "error", message: t("toast.catalogRecoverFailed"), icon: "folder" })
    }
  }, [runCatalogOpenSteps])
  const dismissCatalogDamage = useCallback(
    () => setCatalogDamage(prev => (prev ? { ...prev, hidden: true } : prev)),
    []
  )

  // === FOLLOW ANOTHER APP: the catalog is read again when the window comes back (visibilitychange) ===
  useEffect(() => {
    const onVisible = async () => {
      const root = rootDirHandleRef.current
      if (document.visibilityState !== "visible" || !root || !collectionsReadyRef.current) return
      try {
        const read = await readCatalog(root)
        if (rootDirHandleRef.current !== root) return
        if (read.status === "corrupt" || read.status === "readonly") return notice(read.status)
        if (!read.catalog) return
        setMarksByPath(marksOf(read.catalog))
        const { revision, writer } = read.catalog
        if (revision > catalogRevisionRef.current && writer.app !== "nata-sort")
          addStatus({
            type: "info",
            message: t("toast.catalogUpdatedBy", { app: APP_NAME[writer.app] }),
            icon: "folder"
          })
        catalogRevisionRef.current = revision
        // Folder collections another app changed: the required dialog (not while NATA's own write is in flight).
        if (collectionRunningRef.current || collectionTimerRef.current !== undefined) return
        const plan = planCollectionSync(read.catalog, foldersRef.current, snapshotsRef.current)
        if (planSize(plan) + plan.renames.length > 0) setCollectionPlan(prev => prev ?? plan)
      } catch (err) {
        console.warn("[Catalog] could not follow the catalog:", err)
      }
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [notice])

  // === DIRECTORY LOADING ===
  /** Opens the folder returned by `pickDirectory`, replacing any open project. */
  const openProject = useCallback(
    async (pickDirectory: () => Promise<FileSystemDirectoryHandle>, opts?: { quiet?: boolean }) => {
      addStatus({
        type: "loading",
        message: t("toast.loadingProject"),
        icon: "file"
      })

      try {
        const dirHandle = await pickDirectory()

        // Reloading a (possibly different) folder: drop the previous session.
        revokeAllUrls()
        rawDecodeQueueRef.current.clear()
        failedRawDecodesRef.current.clear()
        setRawFailedKeys(new Set())
        metaQueueRef.current.clear()
        rawDimsDoneRef.current.clear()
        setUndoStack([])
        setSelectedKeys(new Set())
        selectionAnchorRef.current = null
        setExternalChange(false)
        holdDbAutosave(false)
        setCatalogAmbiguities([])
        setMarksByPath(new Map())
        setMovedPaths({})
        setCatalogWritable(true)
        setCatalogDamage(null)
        catalogNoticeRef.current = false
        cancelCollectionSync()
        collectionsReadyRef.current = false
        collectionStartRef.current = null
        removedCollectionsRef.current.clear()
        dropPathsRef.current.clear()
        setCollectionPlan(null)

        rootDirHandleRef.current = dirHandle
        setProjectName(dirHandle.name)
        setProjectId(null)
        setIsLoading(true)
        setError(null)
        setOperations([])

        // === INIT DATABASE: Auto-create if not exists ===
        const dbState = await initProjectDatabase(dirHandle)
        snapshotsRef.current = { ...dbState.collectionSnapshots }
        const cachedMeta = dbState.metadataCache ?? {}
        metadataCacheRef.current = { ...cachedMeta }

        const imageFiles: PhotoFile[] = []
        let index = 0
        let unreadable = 0

        // Scan directory for images (top level only).
        for await (const entry of dirHandle.values()) {
          if (entry.kind === "file" && isSupportedImage(entry.name)) {
            let file: File
            try {
              file = await entry.getFile()
            } catch {
              // One unreadable file (locked, removed mid-scan) must not abort the whole open.
              unreadable++
              continue
            }
            const formatInfo = getFileFormatInfo(entry.name)!
            const key = entry.name

            // Use cached metadata if present; otherwise a lightweight placeholder.
            const cached = cachedMeta[key]
            const metadata: PhotoMetadata = cached ?? {
              fileSize: file.size,
              megapixels: 0,
              dimensions: { width: 0, height: 0 },
              isVideo: formatInfo.category === "video"
            }

            imageFiles.push({
              id: index++,
              key,
              name: entry.name,
              handle: entry,
              file,
              size: file.size,
              format: formatInfo,
              metadata
            })
          }
        }

        // === EXTRACT CAPTURE DATES (concurrent) to order photos chronologically ===
        // Only files without cached metadata are read (header-only), and the cache
        // makes subsequent opens of the same folder instant.
        const cache = metadataCacheRef.current
        const total = imageFiles.length
        let processed = 0
        let cursor = 0
        const worker = async () => {
          while (cursor < imageFiles.length) {
            const p = imageFiles[cursor++]
            if (!cache[p.key]) {
              try {
                cache[p.key] = await extractMetadata(p.file)
              } catch {
                // Leave uncached — ordering falls back to the file's mtime.
              }
            }
            processed++
            if (processed === total || processed % 8 === 0) {
              addStatus({
                type: "loading",
                message: t("toast.readingDates", { processed, total }),
                icon: "file"
              })
            }
          }
        }
        await Promise.all(Array.from({ length: Math.min(METADATA_CONCURRENCY, total || 1) }, () => worker()))

        // Sort by capture date (oldest first); fall back to file mtime.
        const sortTs = (p: PhotoFile) => parseCaptureDate(cache[p.key]?.dateTaken) ?? p.file.lastModified
        imageFiles.sort((a, b) => sortTs(a) - sortTs(b) || a.key.localeCompare(b.key))

        const nextMetaMap = new Map<string, PhotoMetadata>()
        for (const p of imageFiles) {
          const meta = cache[p.key]
          if (meta) {
            nextMetaMap.set(p.key, meta)
            p.metadata = meta
          }
        }

        setPhotos(imageFiles)
        setMetadataByKey(nextMetaMap)
        if (imageFiles.length > 0) {
          void saveRecentProject(dirHandle, imageFiles.length).then(async id => {
            // Only if this folder is still the open one (it may have been closed or replaced meanwhile).
            if (!id || rootDirHandleRef.current !== dirHandle) return
            setProjectId(id)
            // A name given in the recent list replaces the folder's in the top bar.
            const recent = await getRecentProject(id)
            if (recent?.renamed && rootDirHandleRef.current === dirHandle) setProjectName(recent.name)
          })
        }

        // Persist the freshly-extracted metadata so future opens are instant.
        // Fire-and-forget: the write is queued and its errors are handled inside.
        void updateDatabaseMetadata(dirHandle, cache)

        // === RESTORE STATE from database ===
        const restoredFolders: SortFolder[] = []
        folderDirHandlesRef.current.clear()
        for (const folder of dbState.folders) {
          try {
            const folderHandle = await dirHandle.getDirectoryHandle(folder.name)
            restoredFolders.push({ ...folder, dirHandle: folderHandle })
            folderDirHandlesRef.current.set(folder.id, folderHandle)
          } catch {
            addStatus({
              type: "error",
              message: t("toast.folderNotFound", { name: folder.name }),
              icon: "folder"
            })
            console.warn(`[Hook] Folder ${folder.name} not found, skipping`)
          }
        }

        // P and X belong to the catalog now: a folder that still has one keeps existing, without the shortcut.
        const { folders: freed, released } = releaseCatalogShortcuts(restoredFolders)
        if (released.length > 0) {
          restoredFolders.splice(0, restoredFolders.length, ...freed)
          void updateDatabaseFolders(dirHandle, restoredFolders)
          addStatus({
            type: "success",
            message: t("toast.shortcutsReleased", { names: released.join(", ") }),
            icon: "folder"
          })
        }
        setFolders(restoredFolders)

        // The shared catalog: files that moved outside NATA are found again by fingerprint. Never blocks or fails the open.
        void runCatalogOpenSteps(dirHandle, restoredFolders)

        // Drop mappings that point at folders that no longer exist.
        const validFolderIds = new Set(restoredFolders.map(f => f.id))
        const restoredSorted: SortedMapping = {}
        for (const [photoKey, folderId] of Object.entries(dbState.sortedPhotos)) {
          if (validFolderIds.has(folderId)) restoredSorted[photoKey] = folderId
        }
        setSortedPhotos(restoredSorted)
        setMoveModeState(dbState.moveMode)
        setCurrentIndex(Math.min(dbState.currentIndex, Math.max(imageFiles.length - 1, 0)))
        setOperations(dbState.operations ?? [])
        // An in-place reload stays on the photo in view and keeps the selection of photos that are still there.
        const keep = keepViewRef.current
        keepViewRef.current = null
        if (keep) {
          const at = imageFiles.findIndex(p => p.key === keep.key)
          if (at >= 0) setCurrentIndex(at)
          const still = new Set(imageFiles.map(p => p.key))
          setSelectedKeys(new Set([...keep.selected].filter(k => still.has(k))))
        }

        setIsLoading(false)

        if (imageFiles.length === 0) {
          // Nothing to sort: say why instead of announcing success and silently
          // returning to the start screen.
          setError(t("toast.noSupportedPhotos", { name: dirHandle.name }))
        } else {
          if (!opts?.quiet)
            addStatus({
              type: "success",
              message: t("toast.projectLoaded"),
              icon: "file"
            })
          if (unreadable > 0) {
            addStatus({ type: "error", message: t("toast.filesUnreadable", { count: unreadable }), icon: "file" })
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") {
          setError(err.message)
          addStatus({
            type: "error",
            message: t("toast.projectLoadFailed"),
            icon: "file"
          })
        }
        setIsLoading(false)
      } finally {
        clearStatus()
      }
    },
    [revokeAllUrls, runCatalogOpenSteps, cancelCollectionSync]
  )

  const loadDirectory = useCallback(
    () =>
      openProject(async () => {
        if (!("showDirectoryPicker" in window)) throw new Error(t("toast.browserUnsupported"))
        return window.showDirectoryPicker(PROJECT_PICKER_OPTIONS)
      }),
    [openProject]
  )

  const openRecentProject = useCallback(
    (id: string) =>
      openProject(async () => {
        const recent = await getRecentProject(id)
        if (!recent) throw new Error(t("toast.recentMissing"))
        // Stored handles lose access between sessions; this runs inside the click that
        // opened the project, so the browser may show its permission prompt.
        const options = { mode: "readwrite" } as const
        if ((await recent.handle.queryPermission(options)) !== "granted") {
          if ((await recent.handle.requestPermission(options)) !== "granted") {
            throw new Error(t("toast.recentPermissionDenied"))
          }
        }
        return recent.handle
      }),
    [openProject]
  )

  // === DATABASE CHANGED OUTSIDE NATA: checked when the window comes back (visibilitychange) ===
  // NATA writes the database at once on every action, so "unsaved changes" means a write in flight; then the user
  // chooses (banner). Only writes the user can see count (see `mutateDatabase`): the silent metadata cache write is
  // paused while the banner is up (`holdDbAutosave`) and is read from the photos again on demand. Otherwise the
  // project is read again in place, on the same photo, with an info toast.
  const reloadInPlace = useCallback(
    async (root: FileSystemDirectoryHandle) => {
      const { photos: ps, currentIndex: at, selectedKeys: selected } = viewRef.current
      keepViewRef.current = { key: ps[at]?.key, selected }
      await openProject(async () => root, { quiet: true })
      keepViewRef.current = null
      addStatus({ type: "info", message: t("toast.projectChangedOutside"), icon: "folder" })
    },
    [openProject]
  )

  useEffect(() => {
    const onVisible = async () => {
      const root = rootDirHandleRef.current
      if (document.visibilityState !== "visible" || !root || externalChangeRef.current) return
      if (!(await dbChangedOutside(root)) || rootDirHandleRef.current !== root || externalChangeRef.current) return
      const unsaved = useSaveStore.getState().pending > 0 || sortingKeysRef.current.size > 0 || undoingRef.current
      if (unsaved) {
        externalChangeRef.current = true
        holdDbAutosave(true)
        setExternalChange(true)
        return
      }
      await reloadInPlace(root)
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [reloadInPlace])

  const reloadExternal = useCallback(async () => {
    const root = rootDirHandleRef.current
    externalChangeRef.current = false
    setExternalChange(false)
    holdDbAutosave(false)
    if (root) await reloadInPlace(root)
  }, [reloadInPlace])

  const keepMine = useCallback(async () => {
    const root = rootDirHandleRef.current
    externalChangeRef.current = false
    setExternalChange(false)
    holdDbAutosave(false)
    if (root) await acceptDbOnDisk(root)
  }, [])

  const openDroppedFolder = useCallback(
    (dropped: Promise<FileSystemHandle | null>) =>
      openProject(async () => {
        const handle = await dropped
        if (!handle || handle.kind !== "directory") throw new Error(t("toast.dropNotFolder"))
        // A drop counts as a user gesture, so the browser may ask for write access here.
        const dir = handle as FileSystemDirectoryHandle
        const options = { mode: "readwrite" } as const
        if (
          (await dir.queryPermission(options)) !== "granted" &&
          (await dir.requestPermission(options)) !== "granted"
        ) {
          throw new Error(t("toast.recentPermissionDenied"))
        }
        return dir
      }),
    [openProject]
  )

  // === CLOSE PROJECT: drop the session; progress is already in the project DB ===
  const closeProject = useCallback(() => {
    persistMetadata.flush()
    const handle = rootDirHandleRef.current
    if (handle) void saveRecentProject(handle, photos.length)

    revokeAllUrls()
    rawDecodeQueueRef.current.clear()
    failedRawDecodesRef.current.clear()
    setRawFailedKeys(new Set())
    metaQueueRef.current.clear()
    rawDimsDoneRef.current.clear()
    metadataCacheRef.current = {}
    folderDirHandlesRef.current.clear()
    rootDirHandleRef.current = null
    selectionAnchorRef.current = null
    cancelCollectionSync()
    collectionsReadyRef.current = false
    collectionStartRef.current = null
    setCollectionPlan(null)
    setCatalogAmbiguities([])
    setMarksByPath(new Map())
    setMovedPaths({})
    setExternalChange(false)
    holdDbAutosave(false)

    setPhotos([])
    setCurrentIndex(0)
    setFolders([])
    setSortedPhotos({})
    setMoveModeState("copy")
    setOperations([])
    setUndoStack([])
    setSelectedKeys(new Set())
    setMetadataByKey(new Map())
    setIsDecodingRaw(false)
    setError(null)
    setProjectName(null)
    setProjectId(null)
  }, [persistMetadata, revokeAllUrls, photos.length, cancelCollectionSync])

  // === LAZY METADATA: extract for current photo (+ neighbors) on demand ===
  useEffect(() => {
    if (photos.length === 0) return
    const targets = [currentIndex, currentIndex + 1, currentIndex - 1].filter(i => i >= 0 && i < photos.length)
    let cancelled = false

    ;(async () => {
      for (const i of targets) {
        const p = photos[i]
        if (!p) continue
        if (metaQueueRef.current.has(p.key)) continue

        // RAW files need a second, deeper pass: the fast bulk scan only captured
        // the embedded thumbnail's size (e.g. 160×120), so re-extract with libraw
        // for the real sensor dimensions. Everything else is done once cached.
        const existing = metadataByKey.get(p.key)
        const rawNeedsDeepDims =
          p.format.category === "raw" &&
          (!existing || existing.megapixels === 0) &&
          !rawDimsDoneRef.current.has(p.key)
        if (existing && !rawNeedsDeepDims) continue

        metaQueueRef.current.add(p.key)
        if (p.format.category === "raw") rawDimsDoneRef.current.add(p.key)
        try {
          const meta = await extractMetadata(p.file, p.format.category === "raw")
          if (cancelled) return
          metadataCacheRef.current[p.key] = meta
          setMetadataByKey(prev => new Map(prev).set(p.key, meta))
          const rootHandle = rootDirHandleRef.current
          if (rootHandle) persistMetadata(rootHandle, metadataCacheRef.current)
        } catch (err) {
          console.warn("[Hook] metadata extract failed:", err)
        } finally {
          metaQueueRef.current.delete(p.key)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [currentIndex, photos, metadataByKey, persistMetadata])

  // === RAW DECODE: decode current RAW photo on demand ===
  useEffect(() => {
    const currentPhoto = photos[currentIndex]
    if (!currentPhoto || currentPhoto.format.category !== "raw") return
    if (rawPreviewKeysRef.current.has(currentPhoto.key)) return
    if (rawDecodeQueueRef.current.has(currentPhoto.key)) return
    // Don't retry a decode that already failed for this file.
    if (failedRawDecodesRef.current.has(currentPhoto.key)) return

    const decodeCurrentRaw = async () => {
      rawDecodeQueueRef.current.add(currentPhoto.key)
      setIsDecodingRaw(true)

      try {
        const url = await decodeRawImage(currentPhoto.file)
        if (url) {
          rawPreviewKeysRef.current.add(currentPhoto.key)
          setRawPreviewUrls(prev => new Map(prev).set(currentPhoto.key, url))
          failedRawDecodesRef.current.delete(currentPhoto.key)
        } else {
          failedRawDecodesRef.current.add(currentPhoto.key)
          setRawFailedKeys(new Set(failedRawDecodesRef.current))
        }
      } catch (err) {
        console.error("[Hook] RAW decode failed:", err)
        failedRawDecodesRef.current.add(currentPhoto.key)
        setRawFailedKeys(new Set(failedRawDecodesRef.current))
      } finally {
        rawDecodeQueueRef.current.delete(currentPhoto.key)
        setIsDecodingRaw(false)
      }
    }

    decodeCurrentRaw()
  }, [currentIndex, photos, rawRetryTick])

  // === RAW THUMBNAILS: decode small embedded previews for ALL RAW photos in the
  // background (concurrency-capped) so the filmstrip/grid show them. Worker-free
  // and memory-light; each key is attempted at most once per session.
  useEffect(() => {
    const pending = photos.filter(p => p.format.category === "raw" && !rawThumbKeysRef.current.has(p.key))
    if (pending.length === 0) return

    let cancelled = false
    let cursor = 0
    const worker = async () => {
      while (!cancelled && cursor < pending.length) {
        const p = pending[cursor++]
        if (rawThumbKeysRef.current.has(p.key) || rawThumbQueueRef.current.has(p.key)) continue
        rawThumbQueueRef.current.add(p.key)
        try {
          const url = await decodeRawThumbnail(p.file)
          if (cancelled) {
            if (url) URL.revokeObjectURL(url)
          } else {
            rawThumbKeysRef.current.add(p.key) // done (even if no preview) — don't retry
            if (url) setRawThumbUrls(prev => new Map(prev).set(p.key, url))
          }
        } catch {
          rawThumbKeysRef.current.add(p.key)
        } finally {
          rawThumbQueueRef.current.delete(p.key)
        }
      }
    }
    void Promise.all(Array.from({ length: Math.min(3, pending.length) }, () => worker()))

    return () => {
      cancelled = true
    }
  }, [photos])

  // === FOLDER MANAGEMENT ===
  const addFolder = useCallback(
    async (name: string) => {
      const rootHandle = rootDirHandleRef.current
      if (!rootHandle) {
        setError(t("toast.pickFolderFirst"))
        return false
      }

      const rawName = name.trim() || `Folder ${folders.length + 1}`

      const validation = validateFolderName(rawName)
      if (!validation.ok) {
        setError(validation.reason)
        addStatus({ type: "error", message: validation.reason, icon: "folder" })
        return false
      }
      const folderName = validation.name

      if (folders.some(f => f.name.toLowerCase() === folderName.toLowerCase())) {
        const msg = t("toast.folderExists", { name: folderName })
        setError(msg)
        addStatus({ type: "error", message: msg, icon: "folder" })
        return false
      }

      addStatus({ type: "loading", message: t("toast.creatingFolder"), icon: "folder" })

      try {
        // A directory that is already there is not a NATA sort folder (those are in `folders`): never adopt it.
        const taken = await rootHandle.getDirectoryHandle(folderName).then(
          () => true,
          () => false
        )
        if (taken) {
          const msg = t("toast.folderDirExists", { name: folderName })
          setError(msg)
          addStatus({ type: "error", message: msg, icon: "folder" })
          return false
        }
        const dirHandle = await rootHandle.getDirectoryHandle(folderName, {
          create: true
        })

        const newFolder: SortFolder = {
          id: crypto.randomUUID(),
          name: folderName,
          shortcut: folders.length < 9 ? (folders.length + 1).toString() : null,
          color: FOLDER_COLORS[folders.length % FOLDER_COLORS.length],
          createdAt: Date.now(),
          dirHandle
        }

        folderDirHandlesRef.current.set(newFolder.id, dirHandle)
        const updatedFolders = [...folders, newFolder]
        setFolders(updatedFolders)
        setError(null)

        await updateDatabaseFolders(rootHandle, updatedFolders)
        scheduleCollectionSync(rootHandle)

        addStatus({
          type: "success",
          message: t("toast.folderCreated", { name: folderName }),
          icon: "folder"
        })
        return true
      } catch (err) {
        addStatus({ type: "error", message: t("toast.folderCreateFailed"), icon: "folder" })
        setError(
          t("toast.folderCreateError", { error: err instanceof Error ? err.message : t("common.unknownError") })
        )
        return false
      } finally {
        clearStatus()
      }
    },
    [folders, scheduleCollectionSync]
  )

  // Assign a custom sort-shortcut to a folder (or clear it with null). The key is
  // validated against reserved app keys and other folders before it is applied.
  const setFolderShortcut = useCallback(
    async (folderId: string, rawKey: string | null) => {
      const rootHandle = rootDirHandleRef.current
      if (!rootHandle || !folders.some(f => f.id === folderId)) return

      let nextKey: string | null = null
      if (rawKey !== null) {
        const result = validateShortcut(rawKey, folders, folderId)
        if (!result.ok) {
          setError(result.reason)
          addStatus({ type: "error", message: result.reason, icon: "folder" })
          return
        }
        nextKey = result.key
      }

      const updatedFolders = folders.map(f => (f.id === folderId ? { ...f, shortcut: nextKey } : f))
      setFolders(updatedFolders)
      setError(null)

      try {
        await updateDatabaseFolders(rootHandle, updatedFolders)
        addStatus({
          type: "success",
          message: nextKey
            ? t("toast.shortcutChanged", { key: nextKey.toUpperCase() })
            : t("toast.shortcutCleared"),
          icon: "folder"
        })
      } catch {
        addStatus({ type: "error", message: t("toast.shortcutSaveFailed"), icon: "folder" })
      } finally {
        clearStatus()
      }
    },
    [folders]
  )

  const setFolderColor = useCallback(
    async (folderId: string, color: string) => {
      const rootHandle = rootDirHandleRef.current
      if (!rootHandle || !folders.some(f => f.id === folderId)) return
      const updatedFolders = folders.map(f =>
        f.id === folderId ? { ...f, color: normalizeFolderColor(color) } : f
      )
      setFolders(updatedFolders)
      try {
        await updateDatabaseFolders(rootHandle, updatedFolders)
      } catch {
        addStatus({ type: "error", message: t("toast.shortcutSaveFailed"), icon: "folder" })
      }
    },
    [folders]
  )

  // === SHARED CATALOG: the entry of a file that NATA moved (a cut, or its undo) follows it ===
  const trackCatalogMoves = useCallback(
    (
      root: FileSystemDirectoryHandle,
      moves: { key: string; from: string; to: string; handle: FileSystemFileHandle }[]
    ) => {
      if (moves.length === 0) return
      // The marks follow the file at once; the photo is at the root again when `to` is its own name.
      setMarksByPath(prev => {
        const m = new Map(prev)
        for (const mv of moves) {
          const marks = m.get(mv.from)
          m.delete(mv.from)
          if (marks) m.set(mv.to, marks)
        }
        return m
      })
      setMovedPaths(prev => {
        const next = { ...prev }
        for (const mv of moves) {
          if (mv.to === mv.key) delete next[mv.key]
          else next[mv.key] = mv.to
        }
        return next
      })
      catalogMovesRef.current = (async () => {
        const records = []
        for (const m of moves) {
          try {
            records.push({ from: m.from, to: m.to, file: await m.handle.getFile() })
          } catch {
            // A file that cannot be read now is left out; the next open finds it by fingerprint.
          }
        }
        notice(await trackMoves(root, records))
      })()
    },
    [notice]
  )

  const removeFolder = useCallback(
    async (folderId: string): Promise<boolean> => {
      const rootHandle = rootDirHandleRef.current
      const folder = folders.find(f => f.id === folderId)
      if (!folder || !rootHandle) return false

      addStatus({ type: "loading", message: t("toast.deletingFolder"), icon: "folder" })

      try {
        // Only NATA's files go; a folder with anything else in it stays on disk.
        let cleared: ClearedFolder | null = null
        try {
          const dir = await rootHandle.getDirectoryHandle(folder.name)
          const prefix = `${folder.name}/`
          const cutNames = new Set(
            Object.values(movedPaths)
              .filter(p => p.startsWith(prefix))
              .map(p => p.slice(prefix.length))
          )
          cleared = await clearSortFolder(rootHandle, dir, moveMode, cutNames)
        } catch (err) {
          // Already gone is fine; anything else must not be reported as a deletion.
          if (!(err instanceof DOMException && err.name === "NotFoundError")) throw err
        }
        if (cleared) {
          for (const name of cleared.deleted) dropPathsRef.current.add(`${folder.name}/${name}`)
          const byPath = new Map(photos.map(p => [movedPaths[p.key], p.key]))
          const back = cleared.moved.map(m => ({
            key: byPath.get(`${folder.name}/${m.from}`) ?? m.to,
            from: `${folder.name}/${m.from}`,
            to: m.to,
            handle: m.handle
          }))
          trackCatalogMoves(rootHandle, back)
          const handles = new Map(back.map(m => [m.key, m.handle]))
          if (handles.size > 0)
            setPhotos(prev => prev.map(p => (handles.has(p.key) ? { ...p, handle: handles.get(p.key)! } : p)))
        }

        folderDirHandlesRef.current.delete(folderId)

        const updatedFolders = folders.filter(f => f.id !== folderId)
        setFolders(updatedFolders)

        // Drop mappings + undo entries pointing at the removed folder.
        setSortedPhotos(prev => {
          const updated: SortedMapping = {}
          for (const [k, v] of Object.entries(prev)) {
            if (v !== folderId) updated[k] = v
          }
          return updated
        })
        setUndoStack(prev => prev.filter(e => !e.items.some(it => it.folderId === folderId)))

        await updateDatabaseFolders(rootHandle, updatedFolders)
        removedCollectionsRef.current.add(folderId)
        scheduleCollectionSync(rootHandle)

        addStatus(
          cleared && cleared.kept > 0
            ? {
                type: "info",
                message: t("toast.folderKept", { name: folder.name, count: cleared.kept }),
                icon: "folder"
              }
            : { type: "success", message: t("toast.folderDeleted", { name: folder.name }), icon: "folder" }
        )
        return true
      } catch (err) {
        addStatus({ type: "error", message: t("toast.folderDeleteFailed"), icon: "folder" })
        setError(
          t("toast.folderDeleteError", { error: err instanceof Error ? err.message : t("common.unknownError") })
        )
        return false
      } finally {
        clearStatus()
      }
    },
    [folders, photos, movedPaths, moveMode, scheduleCollectionSync, trackCatalogMoves]
  )

  const resolveCatalogAmbiguity = useCallback(
    async (id: string, path: string | null) => {
      const root = rootDirHandleRef.current
      setCatalogAmbiguities(prev => prev.filter(a => a.id !== id))
      if (!root) return
      try {
        notice(await resolveAmbiguity(root, id, path))
      } catch (err) {
        console.warn("[Catalog] could not save the choice:", err)
        notice("failed")
      }
    },
    [notice]
  )

  const deferCatalogAmbiguities = useCallback(() => setCatalogAmbiguities([]), [])

  // Another app's changes to the folder collections: the disk follows them, then the project is read again.
  const applyCollectionChanges = useCallback(async () => {
    const root = rootDirHandleRef.current
    const plan = collectionPlan
    if (!root || !plan) return
    setCollectionPlan(null)
    addStatus({ type: "loading", message: t("toast.collectionsApplying"), icon: "folder" })
    let failed = 0
    try {
      const refs = folders.flatMap(f => (f.dirHandle ? [{ id: f.id, name: f.name, dirHandle: f.dirHandle }] : []))
      const res = await applyCollectionPlan(root, plan, refs, moveMode)
      failed = res.failed
      const nextFolders = folders
        .filter(f => !res.removedFolderIds.includes(f.id))
        .map(f => (res.renamed[f.id] ? { ...f, ...res.renamed[f.id] } : f))
      await updateDatabaseFolders(root, nextFolders)
      await updateDatabaseAfterOperation(root, {
        sortedPatch: res.sorted,
        removedKeys: res.unsorted.filter(u => sortedPhotos[u.key] === u.folderId).map(u => u.key),
        currentIndex,
        totalPhotos: photos.length
      })
      // The collections are written from the directories as they are now, before the project is read again.
      foldersRef.current = nextFolders
      for (const id of res.removedFolderIds) removedCollectionsRef.current.add(id)
      collectionsReadyRef.current = true
      await runCollectionSync(root)
    } catch (err) {
      console.warn("[Catalog] could not apply the collection changes:", err)
      failed++
    } finally {
      clearStatus()
    }
    await openProject(async () => root)
    addStatus(
      failed > 0
        ? { type: "error", message: t("toast.collectionsPartial", { count: failed }), icon: "folder" }
        : { type: "success", message: t("toast.collectionsApplied"), icon: "folder" }
    )
  }, [
    collectionPlan,
    folders,
    moveMode,
    sortedPhotos,
    currentIndex,
    photos.length,
    runCollectionSync,
    openProject
  ])

  const pathOf = (photo: PhotoFile) => movedPaths[photo.key] ?? photo.name

  // The marks by photo key, for the thumbnails and the info panel.
  const catalogMarks = useMemo(() => {
    const byKey = new Map<string, Marks>()
    for (const p of photos) {
      const marks = marksByPath.get(movedPaths[p.key] ?? p.name)
      if (marks) byKey.set(p.key, marks)
    }
    return byKey
  }, [photos, marksByPath, movedPaths])

  // What is in view: the whole folder, or what passes the filter (plus photos that just left it by being marked).
  const visible = useMemo(
    () => visibleIndices(photos, filter, catalogMarks, sortedPhotos, pinned),
    [photos, filter, catalogMarks, sortedPhotos, pinned]
  )

  const setFilter = useCallback(
    (next: CatalogFilter) => {
      const nextVisible = visibleIndices(photos, next, catalogMarks, sortedPhotos)
      setFilterState(next)
      setPinned(NO_PINNED)
      if (projectId) saveFilter(projectId, next)
      // The selection and the current photo follow what stays in view.
      setSelectedKeys(prev => {
        const keep = new Set(nextVisible.map(i => photos[i].key))
        const kept = new Set([...prev].filter(k => keep.has(k)))
        return kept.size === prev.size ? prev : kept
      })
      if (!nextVisible.includes(currentIndex)) {
        const to = stepVisible(nextVisible, currentIndex, 1) ?? stepVisible(nextVisible, currentIndex, -1)
        if (to !== null) setCurrentIndex(to)
      }
    },
    [photos, catalogMarks, sortedPhotos, projectId, currentIndex]
  )

  // Writes the same marks patch to the given photos: shown at once, then written to the catalog.
  const commitMarks = (targets: PhotoFile[], patch: Partial<Marks>): Promise<CatalogWrite | "failed"> => {
    const root = rootDirHandleRef.current!
    const files = targets.map(p => ({
      path: pathOf(p),
      file: p.file,
      marks: { ...(marksByPath.get(pathOf(p)) ?? NO_MARKS), ...patch }
    }))
    // Marked photos that leave the filter stay in view until the user moves on.
    if (isFiltering(filter)) setPinned(new Set(targets.map(p => p.key)))
    setMarksByPath(prev => {
      const m = new Map(prev)
      // A file with no mark left has no entry, as in what `loadMarks` reads back from the catalog.
      for (const f of files) {
        if (f.marks.rating || f.marks.colorLabel || f.marks.flag) m.set(f.path, f.marks)
        else m.delete(f.path)
      }
      return m
    })
    return writeMarks(root, files).then(result => {
      notice(result)
      if (result === "readonly" || result === "corrupt") setCatalogWritable(false)
      if (result !== "written")
        void loadMarks(root).then(m => rootDirHandleRef.current === root && setMarksByPath(m))
      return result
    })
  }

  const applyCatalogAction = (action: CatalogAction) => {
    const root = rootDirHandleRef.current
    const current = photos[currentIndex]
    if (!root || !current || !catalogWritable) return
    const targets = selectedKeys.size > 0 ? photos.filter(p => selectedKeys.has(p.key)) : [current]
    // One decision for the whole selection, taken from the photo in view (else the first selected).
    const lead = targets.find(p => p.key === current.key) ?? targets[0]
    const next = applyAction(catalogMarks.get(lead.key) ?? NO_MARKS, action)
    const patch: Partial<Marks> =
      action.kind === "rating"
        ? { rating: next.rating }
        : action.kind === "label"
          ? { colorLabel: next.colorLabel }
          : { flag: next.flag }
    void commitMarks(targets, patch)
  }

  const setMarksOf = (keys: readonly string[], patch: Partial<Marks>) => {
    const wanted = new Set(keys)
    const targets = photos.filter(p => wanted.has(p.key))
    if (!rootDirHandleRef.current || targets.length === 0 || !catalogWritable)
      return Promise.resolve("skipped" as const)
    return commitMarks(targets, patch)
  }

  // === FILE OPERATIONS ===
  // Shared core for single sort and batch sort: copy/move each photo into
  // `target`, then apply ONE batched state update + ONE undo entry.
  const assignManyToTarget = useCallback(
    async (
      requested: number[],
      target: { id: string; name: string; dirHandle: FileSystemDirectoryHandle },
      mode: MoveMode,
      opts: { advance: boolean; onProgress?: (done: number, total: number) => void }
    ): Promise<AssignResult> => {
      const rootHandle = rootDirHandleRef.current
      // A photo already being sorted is skipped: key auto-repeat or a double-click would otherwise
      // run the same copy/move twice (a duplicate log entry, and a spurious failure when moving).
      const indices = requested.filter(i => photos[i] && !sortingKeysRef.current.has(photos[i].key))
      if (!rootHandle || indices.length === 0) return { ok: 0, failed: 0 }
      for (const i of indices) sortingKeysRef.current.add(photos[i].key)
      setSortingKeys(new Set(sortingKeysRef.current))

      const isBatch = indices.length > 1
      addStatus({
        type: "loading",
        message: isBatch
          ? t("toast.processingBatch", { count: indices.length })
          : mode === "cut"
            ? t("toast.moving", { name: photos[indices[0]]?.name ?? "" })
            : t("toast.copying", { name: photos[indices[0]]?.name ?? "" }),
        icon: "file"
      })

      try {
        const assignedDelta: SortedMapping = {}
        const handleUpdates = new Map<string, FileSystemFileHandle>()
        const ops: SortOperation[] = []
        const undoItems: UndoItem[] = []
        const catalogMoves: { key: string; from: string; to: string; handle: FileSystemFileHandle }[] = []

        for (const idx of indices) {
          const photo = photos[idx]
          if (!photo) continue
          try {
            const { createdName, handle } = await applyAssign(photo, target.dirHandle, mode, rootHandle)
            assignedDelta[photo.key] = target.id
            if (mode === "cut") {
              handleUpdates.set(photo.key, handle)
              catalogMoves.push({
                key: photo.key,
                from: movedPaths[photo.key] ?? photo.name,
                to: `${target.dirHandle.name}/${createdName}`,
                handle
              })
            }
            ops.push({
              photoName: photo.name,
              folderId: target.id,
              folderName: target.name,
              mode,
              success: true,
              timestamp: Date.now()
            })
            undoItems.push({ photoKey: photo.key, photoName: photo.name, createdName, folderId: target.id, mode })
            opts.onProgress?.(ops.length, indices.length)
          } catch (err) {
            ops.push({
              photoName: photo.name,
              folderId: target.id,
              folderName: target.name,
              mode,
              success: false,
              error: err instanceof Error ? err.message : "Unknown error",
              timestamp: Date.now()
            })
            opts.onProgress?.(ops.length, indices.length)
          }
        }

        const okCount = undoItems.length
        const failCount = ops.length - okCount
        trackCatalogMoves(rootHandle, catalogMoves)

        if (handleUpdates.size > 0) {
          setPhotos(prev =>
            prev.map(p => (handleUpdates.has(p.key) ? { ...p, handle: handleUpdates.get(p.key)! } : p))
          )
        }
        // Functional update + a merge-based DB write so overlapping assigns
        // (rapid keying + navigation) never clobber each other's mappings.
        setSortedPhotos(prev => ({ ...prev, ...assignedDelta }))
        if (ops.length > 0) setOperations(prev => [...prev, ...ops])
        if (undoItems.length > 0) {
          setUndoStack(prev => [...prev.slice(-(MAX_UNDO - 1)), { items: undoItems, anchorIndex: indices[0] }])
        }

        let newIndex = currentIndex
        // Stay on a photo that failed so the user sees it and can retry, rather than skipping past it.
        if (opts.advance && failCount === 0) {
          const last = indices[indices.length - 1]
          newIndex = stepVisible(visible, last, 1) ?? last
          setCurrentIndex(newIndex)
          setPinned(NO_PINNED)
        }
        setError(failCount > 0 ? t("toast.processFailed", { count: failCount }) : null)

        await updateDatabaseAfterOperation(rootHandle, {
          sortedPatch: assignedDelta,
          currentIndex: newIndex,
          operations: ops,
          totalPhotos: photos.length
        })
        if (okCount > 0) scheduleCollectionSync(rootHandle)

        haptic(okCount > 0 ? "success" : "error")
        addStatus({
          type: okCount > 0 ? "success" : "error",
          message: isBatch
            ? t("toast.batchProcessed", { ok: okCount }) +
              (failCount ? t("toast.batchFailedSuffix", { fail: failCount }) : "")
            : okCount > 0
              ? t("toast.singleDone", { name: photos[indices[0]]?.name ?? "" })
              : t("toast.singleFail"),
          icon: "file"
        })
        return { ok: okCount, failed: failCount }
      } catch (err) {
        console.warn("[Hook] assign failed:", err)
        addStatus({ type: "error", message: t("toast.singleFail"), icon: "file" })
        return { ok: 0, failed: indices.length }
      } finally {
        for (const i of indices) sortingKeysRef.current.delete(photos[i].key)
        setSortingKeys(new Set(sortingKeysRef.current))
        clearStatus()
      }
    },
    [photos, currentIndex, visible, movedPaths, scheduleCollectionSync, trackCatalogMoves]
  )

  const assignPhotoToFolder = useCallback(
    async (photoIndex: number, folderId: string) => {
      const folder = folders.find(f => f.id === folderId)
      const dirHandle = folder?.dirHandle || folderDirHandlesRef.current.get(folderId)
      if (!folder || !dirHandle) {
        setError(t("toast.targetFolderNotFound"))
        return
      }
      await assignManyToTarget([photoIndex], { id: folder.id, name: folder.name, dirHandle }, moveMode, {
        advance: true
      })
    },
    [folders, moveMode, assignManyToTarget]
  )

  const selectedIndices = useCallback(
    () => photos.map((p, i) => (selectedKeys.has(p.key) ? i : -1)).filter(i => i >= 0),
    [photos, selectedKeys]
  )

  const batchAssignToFolder = useCallback(
    async (folderId: string) => {
      const folder = folders.find(f => f.id === folderId)
      const dirHandle = folder?.dirHandle || folderDirHandlesRef.current.get(folderId)
      if (!folder || !dirHandle) {
        setError(t("toast.targetFolderNotFound"))
        return
      }
      const indices = selectedIndices()
      if (indices.length === 0) return
      await assignManyToTarget(indices, { id: folder.id, name: folder.name, dirHandle }, moveMode, {
        advance: false
      })
      setSelectedKeys(new Set())
      selectionAnchorRef.current = null
    },
    [folders, moveMode, selectedIndices, assignManyToTarget]
  )

  const sortPhotosTo = useCallback(
    async (
      keys: readonly string[],
      folderId: string,
      mode: MoveMode,
      onProgress?: (done: number, total: number) => void
    ): Promise<AssignResult> => {
      const folder = folders.find(f => f.id === folderId)
      const dirHandle = folder?.dirHandle || folderDirHandlesRef.current.get(folderId)
      if (!folder || !dirHandle) {
        setError(t("toast.targetFolderNotFound"))
        return { ok: 0, failed: keys.length }
      }
      const wanted = new Set(keys)
      const indices = photos.flatMap((p, i) => (wanted.has(p.key) ? [i] : []))
      return assignManyToTarget(indices, { id: folder.id, name: folder.name, dirHandle }, mode, {
        advance: false,
        onProgress
      })
    },
    [folders, photos, assignManyToTarget]
  )

  const undoLastOperation = useCallback(async (): Promise<boolean> => {
    const entry = undoStack[undoStack.length - 1]
    const rootHandle = rootDirHandleRef.current
    // A second Ctrl+Z while one is in flight would undo the same entry twice.
    if (!entry || !rootHandle || undoingRef.current) return false
    undoingRef.current = true

    addStatus({ type: "loading", message: t("toast.undoing"), icon: "file" })

    try {
      const removedKeys: string[] = []
      const handleUpdates = new Map<string, FileSystemFileHandle>()
      const catalogMoves: { key: string; from: string; to: string; handle: FileSystemFileHandle }[] = []
      let failed = 0

      // Reverse order so collision-suffixed names unwind cleanly.
      for (const item of entry.items.toReversed()) {
        // A step of a removed folder is dropped with the folder, so its directory is always known here.
        const targetDir = folders.find(f => f.id === item.folderId)?.dirHandle as FileSystemDirectoryHandle
        try {
          if (item.mode === "cut") {
            const movedHandle = await targetDir.getFileHandle(item.createdName)
            await moveFileHandle(movedHandle, rootHandle, item.photoName, targetDir, item.createdName)
            const restored = await rootHandle.getFileHandle(item.photoName)
            handleUpdates.set(item.photoKey, restored)
            catalogMoves.push({
              key: item.photoKey,
              from: `${targetDir.name}/${item.createdName}`,
              to: item.photoName,
              handle: restored
            })
          } else {
            // Copy: just delete the duplicate that was created (and the catalog entry made for it).
            await targetDir.removeEntry(item.createdName)
            dropPathsRef.current.add(`${targetDir.name}/${item.createdName}`)
          }
          removedKeys.push(item.photoKey)
        } catch (err) {
          console.warn("[Hook] undo item failed:", err)
          failed++
        }
      }

      trackCatalogMoves(rootHandle, catalogMoves)
      if (handleUpdates.size > 0) {
        setPhotos(prev =>
          prev.map(p => (handleUpdates.has(p.key) ? { ...p, handle: handleUpdates.get(p.key)! } : p))
        )
      }
      const removedSet = new Set(removedKeys)
      setSortedPhotos(prev => {
        const next: SortedMapping = {}
        for (const [k, v] of Object.entries(prev)) if (!removedSet.has(k)) next[k] = v
        return next
      })
      setUndoStack(prev => prev.slice(0, -1))
      setCurrentIndex(Math.min(entry.anchorIndex, Math.max(photos.length - 1, 0)))
      setError(failed > 0 ? t("toast.undoPartialFail", { count: failed }) : null)

      await updateDatabaseAfterOperation(rootHandle, {
        removedKeys,
        currentIndex: entry.anchorIndex,
        totalPhotos: photos.length
      })
      scheduleCollectionSync(rootHandle)

      addStatus({
        type: "success",
        message:
          entry.items.length > 1
            ? t("toast.undoBatch", { count: entry.items.length })
            : t("toast.undoSingle", { name: entry.items[0]?.photoName ?? "" }),
        icon: "file"
      })
      return true
    } catch (err) {
      console.warn("[Hook] undo failed:", err)
      addStatus({ type: "error", message: t("toast.undoFailed"), icon: "file" })
      return false
    } finally {
      undoingRef.current = false
      clearStatus()
    }
  }, [undoStack, folders, photos.length, scheduleCollectionSync, trackCatalogMoves])

  // Moving on lets a photo that left the filter go (at the end there is nowhere to go, so it stays).
  const navigatePhoto = useCallback(
    (direction: NavigationDirection) => {
      const to = stepVisible(visible, currentIndex, direction === "next" ? 1 : -1)
      if (to === null) return
      setCurrentIndex(to)
      setPinned(NO_PINNED)
    },
    [visible, currentIndex]
  )

  const goToIndex = useCallback(
    (index: number) => {
      setCurrentIndex(Math.max(0, Math.min(index, photos.length - 1)))
      setPinned(NO_PINNED)
    },
    [photos.length]
  )

  const jumpToNextUnsorted = useCallback(() => {
    // Only photos in view, going round from the current one.
    const n = visible.length
    if (n === 0) return
    const start = visible.findIndex(i => i > currentIndex)
    for (let offset = 0; offset < n; offset++) {
      const i = visible[((start === -1 ? 0 : start) + offset) % n]
      const p = photos[i]
      if (p && !sortedPhotos[p.key]) {
        setCurrentIndex(i)
        setPinned(NO_PINNED)
        return
      }
    }
  }, [photos, visible, currentIndex, sortedPhotos])

  // === MULTI-SELECT ===
  const toggleSelect = useCallback(
    (photoIndex: number) => {
      const photo = photos[photoIndex]
      if (!photo) return
      selectionAnchorRef.current = photoIndex
      setSelectedKeys(prev => {
        const next = new Set(prev)
        if (next.has(photo.key)) next.delete(photo.key)
        else next.add(photo.key)
        return next
      })
    },
    [photos]
  )

  const selectOnly = useCallback(
    (photoIndex: number) => {
      const photo = photos[photoIndex]
      if (!photo) return
      selectionAnchorRef.current = photoIndex
      setSelectedKeys(prev => (prev.size === 1 && prev.has(photo.key) ? new Set() : new Set([photo.key])))
    },
    [photos]
  )

  const selectRangeTo = useCallback(
    (photoIndex: number) => {
      const anchor = selectionAnchorRef.current ?? photoIndex
      const lo = Math.min(anchor, photoIndex)
      const hi = Math.max(anchor, photoIndex)
      const target = photos[photoIndex]
      const visibleSet = new Set(visible)
      setSelectedKeys(prev => {
        // Toggle: if the clicked photo is already selected, deselect the whole
        // range; otherwise select it. Repeating shift-click flips it back.
        const shouldSelect = target ? !prev.has(target.key) : true
        const next = new Set(prev)
        for (let i = lo; i <= hi; i++) {
          const p = photos[i]
          if (!p || !visibleSet.has(i)) continue
          if (shouldSelect) next.add(p.key)
          else next.delete(p.key)
        }
        return next
      })
      selectionAnchorRef.current = photoIndex
    },
    [photos, visible]
  )

  const clearSelection = useCallback(() => {
    setSelectedKeys(new Set())
    selectionAnchorRef.current = null
  }, [])

  // Toggle: select every photo, or clear if they are all already selected.
  const toggleSelectAll = useCallback(() => {
    setSelectedKeys(prev => (prev.size >= visible.length ? new Set() : new Set(visible.map(i => photos[i].key))))
    selectionAnchorRef.current = null
  }, [photos, visible])

  // Recreate a photo's object URL after an <img> load error. A fresh URL forces
  // the browser to re-fetch/re-decode (some large images fail the first decode).
  const recreatePreviewUrl = useCallback((photoKey: string) => {
    setPhotos(prev =>
      prev.map(p => {
        if (p.key !== photoKey || !p.format.previewable) return p
        dropPhotoUrl(p)
        return { ...p }
      })
    )
  }, [])

  const retryRawDecode = useCallback((photoKey: string) => {
    failedRawDecodesRef.current.delete(photoKey)
    setRawFailedKeys(new Set(failedRawDecodesRef.current))
    setRawRetryTick(n => n + 1)
  }, [])

  const clearError = useCallback(() => setError(null), [])

  const setMoveMode = useCallback(async (mode: MoveMode) => {
    setMoveModeState(mode)
    const rootHandle = rootDirHandleRef.current
    if (rootHandle) {
      await updateDatabaseMode(rootHandle, mode)
    }
  }, [])

  const getCurrentPhoto = useCallback((): PhotoFile | null => {
    return photos[currentIndex] ?? null
  }, [photos, currentIndex])

  const getOperationStats = useCallback(() => {
    const success = operations.filter(o => o.success).length
    return { success, failed: operations.length - success, total: operations.length }
  }, [operations])

  const getFolderMeta = useCallback(
    (folderId: string | undefined) => {
      if (!folderId) return null
      const f = folders.find(x => x.id === folderId)
      return f ? { name: f.name, color: f.color } : null
    },
    [folders]
  )

  const getCurrentFolder = useCallback(() => {
    const photo = photos[currentIndex]
    if (!photo) return null
    return getFolderMeta(sortedPhotos[photo.key])
  }, [photos, sortedPhotos, currentIndex, getFolderMeta])

  return {
    photos,
    currentIndex,
    folders,
    sortedPhotos,
    isLoading,
    error,
    clearError,
    sortingKeys,
    moveMode,
    operations,
    rawPreviewUrls,
    rawThumbUrls,
    isDecodingRaw,
    rawFailedKeys,
    metadataByKey,
    canUndo: undoStack.length > 0,
    selectedKeys,
    catalogAmbiguities,
    resolveCatalogAmbiguity,
    deferCatalogAmbiguities,
    catalogMarks,
    catalogWritable,
    catalogDamage,
    recoverCatalog: recoverDamagedCatalog,
    dismissCatalogDamage,
    applyCatalogAction,
    setMarksOf,
    collectionPlan,
    applyCollectionChanges,
    projectName,
    projectId,
    loadDirectory,
    openRecentProject,
    openDroppedFolder,
    closeProject,
    addFolder,
    removeFolder,
    setFolderShortcut,
    setFolderColor,
    assignPhotoToFolder,
    undoLastOperation,
    sortPhotosTo,
    getRootHandle: () => rootDirHandleRef.current,
    externalChange,
    reloadExternal,
    keepMine,
    filter,
    setFilter,
    visible,
    navigatePhoto,
    goToIndex,
    jumpToNextUnsorted,
    recreatePreviewUrl,
    retryRawDecode,
    setMoveMode,
    toggleSelect,
    selectOnly,
    selectRangeTo,
    clearSelection,
    toggleSelectAll,
    batchAssignToFolder,
    getCurrentPhoto,
    getCurrentFolder,
    getFolderMeta,
    getOperationStats
  }
}
