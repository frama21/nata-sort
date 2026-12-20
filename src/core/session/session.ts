// The session ("Sesi project"): everything about an open project that is not a view. It opens, restores and closes a
// project, keeps its folders, sorts and undoes, marks photos in the shared catalog, follows another app and the
// database changing outside, and prepares RAW previews and metadata in the background. It holds state (plain data), says
// things with codes (`notify`, `error`) and leaves what only a browser can do (pickers, blob URLs, haptics) to the app,
// which learns of it through events.
import debounce from "lodash.debounce"

import { getFileFormatInfo, isSupportedImage } from "../media/config/file-formats"
import { extractMetadata, parseCaptureDate } from "../media/metadata"
import type { PhotoMetadata } from "../media/types/media.types"
import { coreConfig, notify } from "../ports/config"
import type { FileHandlePort, FolderPort } from "../ports/folder.types"
import { CoreError, type NoticeIcon, type NoticeKind, type NoticeParams } from "../ports/notice"
import { hasValidBackup, readCatalog, recoverCatalog, type CatalogWrite } from "../project/catalog/catalog.service"
import { NO_MARKS, applyAction, marksOf, type CatalogAction, type Marks } from "../project/catalog/marks"
import { loadMarks, writeMarks } from "../project/catalog/marks.service"
import { reconcileOnOpen, resolveAmbiguity, trackMoves } from "../project/catalog/track"
import {
  applyCollectionPlan,
  planCollectionSync,
  planSize,
  syncFolderCollections,
  type CollectionSnapshot
} from "../project/collections/collections"
import {
  acceptDbOnDisk,
  dbChangedOutside,
  holdDbAutosave,
  initProjectDatabase,
  updateDatabaseAfterOperation,
  updateDatabaseCollections,
  updateDatabaseFolders,
  updateDatabaseMetadata,
  updateDatabaseMode
} from "../project/db/project-db.service"
import { applyAssign, clearSortFolder, moveFileHandle, type ClearedFolder } from "../project/files/file-ops"
import { validateFolderName } from "../project/folders/folder-name"
import { releaseCatalogShortcuts, validateShortcut } from "../project/folders/shortcut"
import {
  FOLDER_COLORS,
  MAX_UNDO,
  METADATA_CONCURRENCY,
  METADATA_PERSIST_DEBOUNCE_MS,
  normalizeFolderColor
} from "../project/project.constants"
import type {
  MoveMode,
  NavigationDirection,
  PhotoFile,
  SortFolder,
  SortOperation,
  SortedMapping
} from "../project/project.types"
import { getRecentProject, renameRecentProject, saveRecentProject } from "../project/recent/recent-projects"
import { pendingSaves } from "../project/saves"
import {
  NO_FILTER,
  isFiltering,
  loadFilter,
  saveFilter,
  stepVisible,
  visibleIndices,
  type CatalogFilter
} from "./filter"
import { selectCatalogMarks, selectSelectedIndices, selectVisible } from "./selectors"
import { NO_TRACK, navWindow, trackNav } from "./window"
import type {
  AssignResult,
  Session,
  SessionActions,
  SessionError,
  SessionEvent,
  SessionState,
  UndoItem
} from "./session.types"
import { createStore } from "./store"

const NO_PINNED: ReadonlySet<string> = new Set()

/** The app that wrote the catalog, as the user knows it. */
const APP_NAME = { "nata-sort": "NATA", "rona-photo": "RONA", "kala-video": "KALA" } as const

/** The text of an unexpected failure that is not an `Error` (data, not a translated word). */
const UNKNOWN_ERROR = "Unknown error"

const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : UNKNOWN_ERROR)

/** The batch message when some photos failed. */
const BATCH_WITH_FAILED = "toast.batchProcessedFailed"

type CatalogNotice = CatalogWrite | "failed" | "none" | "valid"
type Move = { key: string; from: string; to: string; handle: FileHandlePort }

const initialState = (): SessionState => ({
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

/**
 * Makes a session: no project is open yet. It reaches the platform through the ports `configureCore` was given.
 * @returns The session.
 */
export const createSession = (): Session => {
  const store = createStore(initialState())
  const { get, set, watch } = store

  // === EVENTS: what the platform does for the session ===
  const eventListeners = new Set<(event: SessionEvent) => void>()
  const emit = (event: SessionEvent) => {
    for (const listener of [...eventListeners]) listener(event)
  }

  // === WHAT THE SESSION KEEPS BESIDES ITS STATE (work in flight, queues, guards) ===
  let rootHandle: FolderPort | null = null
  const folderDirHandles = new Map<string, FolderPort>()
  /** Keys of photos whose copy/move is in flight. */
  const sortingSet = new Set<string>()
  let undoing = false
  let catalogNoticeShown = false
  /** Revision of the shared catalog when this project last read it (to tell when another app wrote). */
  let catalogRevision = 0
  // Folder collections in the shared catalog: what NATA last wrote, whether it may write them now (not before another
  // app's changes were looked at), and what the next write removes.
  let snapshots: Record<string, CollectionSnapshot> = {}
  let collectionsReady = false
  /** A folder-collection write is in flight: the catalog then changes by NATA's own hand. */
  let collectionRunning = false
  const removedCollections = new Set<string>()
  const dropPaths = new Set<string>()
  /** The folders as the collections see them: follows `state.folders`, but is set by hand while changes are applied. */
  let foldersNow: SortFolder[] = []
  let catalogMoves: Promise<unknown> = Promise.resolve()
  /** Starts the folder collections once the catalog ambiguities are answered or deferred. */
  let collectionStart: (() => Promise<void>) | null = null
  /** Anchor index for shift-click range selection. */
  let selectionAnchor: number | null = null
  /** What an in-place reload keeps: the photo in view and the selection. */
  let keepView: { key: string | undefined; selected: ReadonlySet<string> } | null = null
  let collectionTimer: ReturnType<typeof setTimeout> | undefined
  /** The project the filter in the state was loaded for. */
  let filterFor: string | null = null

  // RAW work and lazy metadata.
  const rawDecodeQueue = new Set<string>()
  const rawPreviewKeys = new Set<string>()
  const failedRawDecodes = new Set<string>()
  /** RAW photos whose embedded preview was tried (with or without a result). */
  const rawEmbeddedDone = new Set<string>()
  /** RAW photos whose preview is not sharp (or missing): a full decode may improve them. */
  const rawSoft = new Set<string>()
  /** RAW photos whose full decode was started, so it runs at most once. */
  const rawFullKeys = new Set<string>()
  let rawPumping = false
  let rawLaneBusy = false
  /** RAW photos whose embedded preview is being decoded right now (the photo in view and one neighbour at most). */
  const rawInFlight = new Set<string>()
  /** The RAW previews of this many photos on each side of the one in view stay (cheap; stepping back is common). */
  const RAW_KEPT_AROUND = 12
  let rawFullTimer: ReturnType<typeof setTimeout> | undefined
  let rawFullTimerKey: string | undefined
  const rawThumbKeys = new Set<string>()
  const rawThumbQueue = new Set<string>()
  const metaQueue = new Set<string>()
  // RAW files whose real (libraw) dimensions have already been resolved, so the lazy deep-dims pass runs at most once per file.
  const rawDimsDone = new Set<string>()
  let metadataCache: Record<string, PhotoMetadata> = {}

  // === SMALL HELPERS ===
  const tell = (kind: Exclude<NoticeKind, "clear">, code: string, icon: NoticeIcon, params?: NoticeParams) =>
    notify({ kind, code, params, icon })
  const clearNotice = () => notify({ kind: "clear" })
  const setError = (error: SessionError | null) => set({ error })

  // A refused name or shortcut: the reason is the error and an error notice (the UI translates both).
  const refuse = (failure: { code: string; params?: NoticeParams }) => {
    setError({ code: failure.code, params: failure.params })
    tell("error", failure.code, "folder", failure.params)
  }

  // The project id changes with the project; the filter is kept per project, so another project's is not carried over.
  const setProjectId = (id: string | null) => {
    set({ projectId: id })
    if (id === filterFor) return
    filterFor = id
    set({ filter: id ? loadFilter(id) : NO_FILTER, pinned: NO_PINNED })
  }

  // === BLOB URL LIFECYCLE: the app revokes what the session lets go of ===
  const revokeAllUrls = () => {
    emit({ type: "photoUrlsCleared" })
    const { rawPreviewUrls, rawThumbUrls } = get()
    rawPreviewUrls.forEach(url => emit({ type: "urlRevoked", url }))
    rawThumbUrls.forEach(url => emit({ type: "urlRevoked", url }))
    set({ rawPreviewUrls: new Map(), rawThumbUrls: new Map() })
    rawPreviewKeys.clear()
    rawEmbeddedDone.clear()
    rawSoft.clear()
    rawFullKeys.clear()
    rawThumbKeys.clear()
    rawThumbQueue.clear()
  }

  // === DEBOUNCED METADATA PERSIST ===
  const persistMetadata = debounce(
    (handle: FolderPort, cache: Record<string, PhotoMetadata>) => updateDatabaseMetadata(handle, cache),
    METADATA_PERSIST_DEBOUNCE_MS
  )

  // === REACTIONS TO STATE (what effects were) ===
  watch(
    s => [s.folders],
    ({ folders }) => {
      foldersNow = folders
    }
  )
  watch(
    s => [s.catalogAmbiguities],
    ({ catalogAmbiguities }) => {
      if (catalogAmbiguities.length > 0 || !collectionStart) return
      const start = collectionStart
      collectionStart = null
      void start()
    }
  )

  // Why the shared catalog was not changed: a toast (read-only, failed write) or, when damaged, the banner.
  const noticeCatalog = (result: CatalogNotice) => {
    const code =
      result === "readonly" ? "toast.catalogReadonly" : result === "failed" ? "toast.catalogWriteFailed" : null
    if (!code || catalogNoticeShown) return
    catalogNoticeShown = true
    tell(result === "failed" ? "error" : "info", code, "folder")
  }
  const notice = (result: CatalogNotice) => {
    noticeCatalog(result)
    if (result !== "corrupt") return
    const root = rootHandle
    if (!root) return
    set({ catalogWritable: false })
    void hasValidBackup(root).then(backup => {
      if (rootHandle === root) set(s => ({ catalogDamage: { backup, hidden: s.catalogDamage?.hidden ?? false } }))
    })
  }

  // === FOLDER COLLECTIONS: each sort folder's collection in the shared catalog follows its directory ===
  const runCollectionSync = async (root: FolderPort) => {
    if (!collectionsReady || rootHandle !== root) return
    await catalogMoves // a cut's entry must have its new path before the folder is listed
    const removedIds = [...removedCollections]
    const dropped = [...dropPaths]
    removedCollections.clear()
    dropPaths.clear()
    const folderRefs = foldersNow.flatMap(f =>
      f.dirHandle ? [{ id: f.id, name: f.name, dirHandle: f.dirHandle }] : []
    )
    collectionRunning = true
    try {
      const { result, snapshots: written } = await syncFolderCollections(root, folderRefs, {
        removedIds,
        dropPaths: dropped
      })
      if (rootHandle !== root) return
      notice(result)
      if (result !== "written") return
      const next = { ...snapshots, ...written }
      for (const id of removedIds) delete next[id]
      snapshots = next
      await updateDatabaseCollections(root, next)
    } finally {
      collectionRunning = false
    }
  }
  // Quick sorts in a row are written once.
  const cancelCollectionSync = () => {
    clearTimeout(collectionTimer)
    collectionTimer = undefined
  }
  const scheduleCollectionSync = (root: FolderPort) => {
    clearTimeout(collectionTimer)
    collectionTimer = setTimeout(() => {
      collectionTimer = undefined
      void runCollectionSync(root)
    }, 400)
  }

  // === SHARED CATALOG, ON OPEN (and again after a damaged catalog is repaired) ===
  // Reconciles the catalog with the folder (`dirHandle`, with the sort folders as restored), loads the marks, and starts
  // the folder collections (or asks about another app's changes to them). Never blocks or fails the open.
  const runCatalogOpenSteps = (dirHandle: FolderPort, sortFolders: SortFolder[]) =>
    reconcileOnOpen(
      dirHandle,
      sortFolders.flatMap(f => (f.dirHandle ? [f.dirHandle] : []))
    )
      .then(r => {
        notice(r.status)
        if (rootHandle !== dirHandle) return
        set({
          catalogAmbiguities: r.ambiguous,
          catalogWritable: r.status !== "readonly" && r.status !== "corrupt"
        })
        if (r.status === "valid" || r.status === "readonly")
          void loadMarks(dirHandle).then(m => rootHandle === dirHandle && set({ marksByPath: m }))
        if (r.status === "readonly" || r.status === "corrupt") return
        const start = () =>
          readCatalog(dirHandle).then(read => {
            if (rootHandle !== dirHandle) return
            catalogRevision = read.catalog?.revision ?? 0
            // Another app's changes to the folder collections are applied (or the project closed) before
            // NATA writes them again; without any, the collections are written from the directories.
            const plan = read.catalog ? planCollectionSync(read.catalog, sortFolders, snapshots) : null
            if (plan && planSize(plan) + plan.renames.length > 0) {
              set({ collectionPlan: plan })
              return
            }
            collectionsReady = true
            if (sortFolders.length > 0) void runCollectionSync(dirHandle)
          })
        // Which file an entry is decides where the collections' files are: after the ambiguities.
        if (r.ambiguous.length > 0) collectionStart = start
        else return start()
      })
      .catch(err => console.warn("[Catalog] could not read the catalog:", err))

  /** Repairs a damaged catalog (restore from backup or start anew), then runs the open-time steps again. */
  const recoverDamagedCatalog = async () => {
    const root = rootHandle
    if (!root) return
    try {
      const how = await recoverCatalog(root)
      if (rootHandle !== root) return
      set({ catalogDamage: null })
      collectionsReady = false
      catalogNoticeShown = false
      await runCatalogOpenSteps(root, foldersNow)
      if (how !== "ok")
        tell("success", how === "restored" ? "toast.catalogRestored" : "toast.catalogStarted", "folder")
    } catch (err) {
      console.warn("[Catalog] could not repair the catalog:", err)
      tell("error", "toast.catalogRecoverFailed", "folder")
    }
  }
  const dismissCatalogDamage = () =>
    set(s => ({ catalogDamage: s.catalogDamage ? { ...s.catalogDamage, hidden: true } : s.catalogDamage }))

  // === FOLLOW ANOTHER APP: the catalog is read again when the window comes back ===
  const followCatalog = async () => {
    const root = rootHandle
    if (!root || !collectionsReady) return
    try {
      const read = await readCatalog(root)
      if (rootHandle !== root) return
      if (read.status === "corrupt" || read.status === "readonly") return notice(read.status)
      if (!read.catalog) return
      set({ marksByPath: marksOf(read.catalog) })
      const { revision, writer } = read.catalog
      if (revision > catalogRevision && writer.app !== "nata-sort")
        tell("info", "toast.catalogUpdatedBy", "folder", { app: APP_NAME[writer.app] })
      catalogRevision = revision
      // Folder collections another app changed: the required dialog (not while NATA's own write is in flight).
      if (collectionRunning || collectionTimer !== undefined) return
      const plan = planCollectionSync(read.catalog, foldersNow, snapshots)
      if (planSize(plan) + plan.renames.length > 0) set(s => ({ collectionPlan: s.collectionPlan ?? plan }))
    } catch (err) {
      console.warn("[Catalog] could not follow the catalog:", err)
    }
  }

  // === DIRECTORY LOADING ===
  // Opens the folder `pickDirectory` returns, replacing any open project.
  const openProject = async (pickDirectory: () => Promise<FolderPort>, opts?: { quiet?: boolean }) => {
    tell("loading", "toast.loadingProject", "file")

    try {
      const dirHandle = await pickDirectory()

      // Reloading a (possibly different) folder: drop the previous session.
      revokeAllUrls()
      rawDecodeQueue.clear()
      failedRawDecodes.clear()
      set({ rawFailedKeys: new Set() })
      metaQueue.clear()
      rawDimsDone.clear()
      set({ undoStack: [], selectedKeys: new Set() })
      selectionAnchor = null
      set({ externalChange: false })
      holdDbAutosave(false)
      set({
        catalogAmbiguities: [],
        marksByPath: new Map(),
        movedPaths: {},
        catalogWritable: true,
        catalogDamage: null
      })
      catalogNoticeShown = false
      cancelCollectionSync()
      collectionsReady = false
      collectionStart = null
      removedCollections.clear()
      dropPaths.clear()
      set({ collectionPlan: null })

      rootHandle = dirHandle
      set({ projectName: dirHandle.name })
      setProjectId(null)
      set({ isLoading: true, error: null, operations: [] })

      // === INIT DATABASE: Auto-create if not exists ===
      const dbState = await initProjectDatabase(dirHandle)
      snapshots = { ...dbState.collectionSnapshots }
      const cachedMeta = dbState.metadataCache ?? {}
      metadataCache = { ...cachedMeta }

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
      const cache = metadataCache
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
            tell("loading", "toast.readingDates", "file", { processed, total })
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

      set({ photos: imageFiles, metadataByKey: nextMetaMap })
      if (imageFiles.length > 0) {
        void saveRecentProject(dirHandle, imageFiles.length).then(async id => {
          // Only if this folder is still the open one (it may have been closed or replaced meanwhile).
          if (!id || rootHandle !== dirHandle) return
          setProjectId(id)
          // A name given in the recent list replaces the folder's in the top bar.
          const recent = await getRecentProject(id)
          if (recent?.renamed && rootHandle === dirHandle) set({ projectName: recent.name })
        })
      }

      // Persist the freshly-extracted metadata so future opens are instant.
      // Fire-and-forget: the write is queued and its errors are handled inside.
      void updateDatabaseMetadata(dirHandle, cache)

      // === RESTORE STATE from database ===
      const restoredFolders: SortFolder[] = []
      folderDirHandles.clear()
      for (const folder of dbState.folders) {
        try {
          const folderHandle = await dirHandle.getDirectoryHandle(folder.name)
          restoredFolders.push({ ...folder, dirHandle: folderHandle })
          folderDirHandles.set(folder.id, folderHandle)
        } catch {
          tell("error", "toast.folderNotFound", "folder", { name: folder.name })
          console.warn(`[Hook] Folder ${folder.name} not found, skipping`)
        }
      }

      // P and X belong to the catalog now: a folder that still has one keeps existing, without the shortcut.
      const { folders: freed, released } = releaseCatalogShortcuts(restoredFolders)
      if (released.length > 0) {
        restoredFolders.splice(0, restoredFolders.length, ...freed)
        void updateDatabaseFolders(dirHandle, restoredFolders)
        tell("success", "toast.shortcutsReleased", "folder", { names: released.join(", ") })
      }
      set({ folders: restoredFolders })

      // The shared catalog: files that moved outside NATA are found again by fingerprint. Never blocks or fails the open.
      void runCatalogOpenSteps(dirHandle, restoredFolders)

      // Drop mappings that point at folders that no longer exist.
      const validFolderIds = new Set(restoredFolders.map(f => f.id))
      const restoredSorted: SortedMapping = {}
      for (const [photoKey, folderId] of Object.entries(dbState.sortedPhotos)) {
        if (validFolderIds.has(folderId)) restoredSorted[photoKey] = folderId
      }
      set({
        sortedPhotos: restoredSorted,
        moveMode: dbState.moveMode,
        currentIndex: Math.min(dbState.currentIndex, Math.max(imageFiles.length - 1, 0)),
        operations: dbState.operations ?? []
      })
      // An in-place reload stays on the photo in view and keeps the selection of photos that are still there.
      const keep = keepView
      keepView = null
      if (keep) {
        const at = imageFiles.findIndex(p => p.key === keep.key)
        if (at >= 0) set({ currentIndex: at })
        const still = new Set(imageFiles.map(p => p.key))
        set({ selectedKeys: new Set([...keep.selected].filter(k => still.has(k))) })
      }

      set({ isLoading: false })

      if (imageFiles.length === 0) {
        // Nothing to sort: say why instead of announcing success and silently
        // returning to the start screen.
        setError({ code: "toast.noSupportedPhotos", params: { name: dirHandle.name } })
      } else {
        if (!opts?.quiet) tell("success", "toast.projectLoaded", "file")
        if (unreadable > 0) tell("error", "toast.filesUnreadable", "file", { count: unreadable })
      }
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        setError(
          err instanceof CoreError ? { code: err.code, params: err.params } : { code: "", text: err.message }
        )
        tell("error", "toast.projectLoadFailed", "file")
      }
      set({ isLoading: false })
    } finally {
      clearNotice()
    }
  }

  const openFolder = (folder: FolderPort | Promise<FolderPort>) => openProject(async () => folder)

  const openRecentProject = (id: string) =>
    openProject(async () => {
      const recent = await getRecentProject(id)
      if (!recent) throw new CoreError("toast.recentMissing")
      // Stored handles lose access between sessions; this runs inside the click that
      // opened the project, so the browser may show its permission prompt.
      const options = { mode: "readwrite" } as const
      if ((await recent.handle.queryPermission?.(options)) !== "granted") {
        if ((await recent.handle.requestPermission?.(options)) !== "granted") {
          throw new CoreError("toast.recentPermissionDenied")
        }
      }
      return recent.handle
    })

  // === DATABASE CHANGED OUTSIDE NATA: checked when the window comes back ===
  // NATA writes the database at once on every action, so "unsaved changes" means a write in flight; then the user
  // chooses (banner). Only writes the user can see count (see `mutateDatabase`): the silent metadata cache write is
  // paused while the banner is up (`holdDbAutosave`) and is read from the photos again on demand. Otherwise the
  // project is read again in place, on the same photo, with an info toast.
  const reloadInPlace = async (root: FolderPort) => {
    const { photos: ps, currentIndex: at, selectedKeys: selected } = get()
    keepView = { key: ps[at]?.key, selected }
    await openProject(async () => root, { quiet: true })
    keepView = null
    tell("info", "toast.projectChangedOutside", "folder")
  }

  const checkDatabase = async () => {
    const root = rootHandle
    if (!root || get().externalChange) return
    if (!(await dbChangedOutside(root)) || rootHandle !== root || get().externalChange) return
    const unsaved = pendingSaves() > 0 || sortingSet.size > 0 || undoing
    if (unsaved) {
      holdDbAutosave(true)
      set({ externalChange: true })
      return
    }
    await reloadInPlace(root)
  }

  const windowFocused = async () => {
    await Promise.all([followCatalog(), checkDatabase()])
  }

  const reloadExternal = async () => {
    const root = rootHandle
    set({ externalChange: false })
    holdDbAutosave(false)
    if (root) await reloadInPlace(root)
  }

  const keepMine = async () => {
    const root = rootHandle
    set({ externalChange: false })
    holdDbAutosave(false)
    if (root) await acceptDbOnDisk(root)
  }

  // === RENAME PROJECT: the name in the recent list, and in the top bar; the folder on disk keeps its own ===
  const renameProject = async (name: string) => {
    const id = get().projectId
    const renamed = id ? await renameRecentProject(id, name) : undefined
    if (!renamed) return false
    set({ projectName: renamed.name })
    return true
  }

  // === CLOSE PROJECT: drop the session; progress is already in the project DB ===
  const closeProject = () => {
    persistMetadata.flush()
    const handle = rootHandle
    if (handle) void saveRecentProject(handle, get().photos.length)

    revokeAllUrls()
    rawDecodeQueue.clear()
    failedRawDecodes.clear()
    set({ rawFailedKeys: new Set() })
    metaQueue.clear()
    rawDimsDone.clear()
    metadataCache = {}
    folderDirHandles.clear()
    rootHandle = null
    selectionAnchor = null
    cancelCollectionSync()
    collectionsReady = false
    collectionStart = null
    set({
      collectionPlan: null,
      catalogAmbiguities: [],
      marksByPath: new Map(),
      movedPaths: {},
      externalChange: false
    })
    holdDbAutosave(false)

    set({
      photos: [],
      currentIndex: 0,
      folders: [],
      sortedPhotos: {},
      moveMode: "copy",
      operations: [],
      undoStack: [],
      selectedKeys: new Set(),
      metadataByKey: new Map(),
      isDecodingRaw: false,
      error: null,
      projectName: null
    })
    setProjectId(null)
  }

  // === NAVIGATION: which way the user is stepping, and a counter that makes work for an older photo stale ===
  // Registered before the watchers that read them, so they see the new epoch in the same flush.
  let track = NO_TRACK
  let trackedIndex = get().currentIndex
  watch(
    s => [s.currentIndex],
    s => {
      const visible = selectVisible(s)
      track = trackNav(track, visible.indexOf(trackedIndex), visible.indexOf(s.currentIndex), Date.now())
      trackedIndex = s.currentIndex
      set(cur => ({ navEpoch: cur.navEpoch + 1, navDirection: track.direction }))
    }
  )

  // === LAZY METADATA: extract for current photo (+ neighbors) on demand ===
  watch(
    s => [s.currentIndex, s.photos, s.metadataByKey, s.navEpoch],
    s => {
      const { photos, currentIndex, metadataByKey, navEpoch: epoch } = s
      if (photos.length === 0) return
      // Most urgent first, following the filter and the direction of travel.
      const targets = navWindow(selectVisible(s), currentIndex, s.navDirection).filter(
        i => i >= 0 && i < photos.length
      )
      let cancelled = false

      void (async () => {
        for (const i of targets) {
          if (get().navEpoch !== epoch) return // stale: the user already moved on, a newer run has the new window
          const p = photos[i]
          if (!p) continue
          if (metaQueue.has(p.key)) continue

          // RAW files need a second, deeper pass: the fast bulk scan only captured
          // the embedded thumbnail's size (e.g. 160×120), so re-extract with libraw
          // for the real sensor dimensions. Everything else is done once cached.
          const existing = metadataByKey.get(p.key)
          const rawNeedsDeepDims =
            p.format.category === "raw" && (!existing || existing.megapixels === 0) && !rawDimsDone.has(p.key)
          if (existing && !rawNeedsDeepDims) continue

          metaQueue.add(p.key)
          if (p.format.category === "raw") rawDimsDone.add(p.key)
          try {
            const meta = await extractMetadata(p.file, p.format.category === "raw")
            if (cancelled) return
            metadataCache[p.key] = meta
            set(s => ({ metadataByKey: new Map(s.metadataByKey).set(p.key, meta) }))
            if (rootHandle) persistMetadata(rootHandle, metadataCache)
          } catch (err) {
            console.warn("[Hook] metadata extract failed:", err)
          } finally {
            metaQueue.delete(p.key)
          }
        }
      })()

      return () => {
        cancelled = true
      }
    }
  )

  // === RAW DECODE: the photo in view first, then its neighbours (embedded previews only, one at a time) ===
  // The embedded JPEG is quick, so the photos around the current one get it ahead of time. The slow libraw decode runs
  // only for a photo that stayed in view for FULL_RAW_DELAY_MS with a preview that is not sharp, or when the viewer
  // asks for it (the user zoomed in).
  const FULL_RAW_DELAY_MS = 250
  const isCurrentRaw = (key: string) => {
    const s = get()
    return s.photos[s.currentIndex]?.key === key
  }
  // The photos whose RAW previews are worth keeping: the preparation window and the ones around the photo in view.
  const keptRawKeys = (s: SessionState) => {
    const visible = selectVisible(s)
    const keys = new Set(navWindow(visible, s.currentIndex, s.navDirection).map(i => s.photos[i]?.key))
    const at = visible.indexOf(s.currentIndex)
    if (at >= 0)
      for (let k = Math.max(0, at - RAW_KEPT_AROUND); k <= Math.min(visible.length - 1, at + RAW_KEPT_AROUND); k++)
        keys.add(s.photos[visible[k]]?.key)
    return keys
  }
  const inRawWindow = (key: string) => keptRawKeys(get()).has(key)
  const failRaw = (key: string) => {
    failedRawDecodes.add(key)
    set({ rawFailedKeys: new Set(failedRawDecodes) })
  }
  // Shows a decoded preview, replacing (and revoking) an older one. A photo that left the window while it was being
  // decoded is not worth the memory: its URL is let go.
  const storeRawPreview = (key: string, url: string): boolean => {
    if (!inRawWindow(key)) {
      emit({ type: "urlRevoked", url })
      return false
    }
    const old = get().rawPreviewUrls.get(key)
    if (old) emit({ type: "urlRevoked", url: old })
    rawPreviewKeys.add(key)
    set(s => ({ rawPreviewUrls: new Map(s.rawPreviewUrls).set(key, url) }))
    failedRawDecodes.delete(key)
    return true
  }
  // Runs `decode` for a RAW photo; the spinner state (`isDecodingRaw`) covers the photo in view only.
  const withRawSpinner = async (key: string, decode: () => Promise<void>) => {
    const current = isCurrentRaw(key)
    if (current) {
      rawDecodeQueue.add(key)
      set({ isDecodingRaw: true })
    }
    try {
      await decode()
    } finally {
      if (current) {
        rawDecodeQueue.delete(key)
        set({ isDecodingRaw: false })
      }
    }
  }

  const decodeEmbeddedRaw = (photo: PhotoFile) =>
    withRawSpinner(photo.key, async () => {
      const { key } = photo
      try {
        const res = await coreConfig().decoder?.decodeRaw(photo.file)
        if (!res) {
          // Nothing to show yet: the full decode may still find a picture.
          rawEmbeddedDone.add(key)
          rawSoft.add(key)
        } else if (storeRawPreview(key, res.url)) {
          rawEmbeddedDone.add(key)
          if (!res.sharp) rawSoft.add(key)
        }
      } catch (err) {
        console.error("[Hook] RAW decode failed:", err)
        rawEmbeddedDone.add(key)
        rawSoft.add(key)
        if (isCurrentRaw(key)) failRaw(key)
      }
    })

  const decodeFullRaw = async (photo: PhotoFile) => {
    const { key } = photo
    if (rawFullKeys.has(key)) return
    rawFullKeys.add(key)
    await withRawSpinner(key, async () => {
      try {
        const res = await coreConfig().decoder?.decodeRaw(photo.file, { full: true })
        if (res) {
          if (!storeRawPreview(key, res.url)) rawFullKeys.delete(key)
        } else if (!rawPreviewKeys.has(key)) failRaw(key)
      } catch (err) {
        console.error("[Hook] full RAW decode failed:", err)
        if (!rawPreviewKeys.has(key)) failRaw(key)
      }
    })
  }

  const clearFullTimer = () => {
    clearTimeout(rawFullTimer)
    rawFullTimerKey = undefined
  }
  // Once the photo in view has a preview that is not sharp and has stayed put for FULL_RAW_DELAY_MS, decode it fully.
  const scheduleFullRaw = () => {
    const s = get()
    const photo = s.photos[s.currentIndex]
    if (!photo || rawFullTimerKey === photo.key) return
    if (!rawSoft.has(photo.key) || rawFullKeys.has(photo.key) || failedRawDecodes.has(photo.key)) return
    rawFullTimerKey = photo.key
    rawFullTimer = setTimeout(() => {
      rawFullTimerKey = undefined
      void decodeFullRaw(photo)
    }, FULL_RAW_DELAY_MS)
  }

  // The embedded previews of the RAW photos in the window, most urgent first, one at a time. Every round reads the
  // window again, so a photo the user moved away from is never started and the order follows the direction of travel.
  const pumpRaw = async () => {
    if (rawPumping) return
    rawPumping = true
    try {
      for (;;) {
        const s = get()
        // Strict priority: no neighbour starts while the photo in view still waits for its own preview (its lane is on
        // it); the lane calls `pumpRaw` again when it ends, success or failure. A decode that is already running cannot
        // be cancelled, but this re-read after it keeps the old position's next items from starting.
        const current = s.photos[s.currentIndex]
        if (
          current?.format.category === "raw" &&
          !rawEmbeddedDone.has(current.key) &&
          !failedRawDecodes.has(current.key)
        )
          return
        const photo = navWindow(selectVisible(s), s.currentIndex, s.navDirection)
          .map(i => s.photos[i])
          .find(
            p =>
              p?.format.category === "raw" &&
              !rawEmbeddedDone.has(p.key) &&
              !failedRawDecodes.has(p.key) &&
              !rawInFlight.has(p.key)
          )
        if (!photo) return
        rawInFlight.add(photo.key)
        try {
          await decodeEmbeddedRaw(photo)
        } finally {
          rawInFlight.delete(photo.key)
        }
        scheduleFullRaw()
      }
    } finally {
      rawPumping = false
    }
  }

  // The photo in view has a lane of its own, so a neighbour that is still being decoded when the user jumps (a decode
  // cannot be cancelled) never makes the photo in view wait for it.
  const startCurrentRaw = () => {
    if (rawLaneBusy) return // one at a time: when it ends, whatever is in view then is started
    const s = get()
    const photo = s.photos[s.currentIndex]
    if (
      photo?.format.category !== "raw" ||
      rawEmbeddedDone.has(photo.key) ||
      failedRawDecodes.has(photo.key) ||
      rawInFlight.has(photo.key)
    )
      return
    rawLaneBusy = true
    rawInFlight.add(photo.key)
    void decodeEmbeddedRaw(photo).finally(() => {
      rawLaneBusy = false
      rawInFlight.delete(photo.key)
      scheduleFullRaw()
      startCurrentRaw()
      void pumpRaw()
    })
  }

  watch(
    s => [s.currentIndex, s.photos, s.rawRetryTick, s.navEpoch, s.navDirection],
    () => {
      startCurrentRaw()
      void pumpRaw()
      scheduleFullRaw()
      return clearFullTimer
    }
  )

  // A RAW preview outside the window and further than RAW_KEPT_AROUND photos from the one in view is let go (its URL
  // revoked, its bookkeeping forgotten so the photo decodes again when the user comes back). The photo in view is kept. Registered after the navigation watcher,
  // so it sees the new epoch.
  watch(
    s => [s.currentIndex, s.photos, s.navEpoch, s.navDirection, s.filter],
    s => {
      if (s.rawPreviewUrls.size === 0) return
      const keep = keptRawKeys(s)
      const gone = [...s.rawPreviewUrls].filter(([key]) => !keep.has(key))
      if (gone.length === 0) return
      const next = new Map(s.rawPreviewUrls)
      for (const [key, url] of gone) {
        emit({ type: "urlRevoked", url })
        next.delete(key)
        rawPreviewKeys.delete(key)
        rawEmbeddedDone.delete(key)
        rawSoft.delete(key)
        rawFullKeys.delete(key)
      }
      set({ rawPreviewUrls: next })
    }
  )

  // The viewer asks for the full decode of a RAW (the user zoomed past 1x). Only once per photo, and only when there
  // is already a preview to improve.
  const requestFullRaw = (photoKey: string) => {
    const photo = get().photos.find(p => p.key === photoKey)
    if (photo?.format.category === "raw" && rawPreviewKeys.has(photoKey)) void decodeFullRaw(photo)
  }

  // === RAW THUMBNAILS: decode small embedded previews for ALL RAW photos in the
  // background (concurrency-capped) so the filmstrip/grid show them. Worker-free
  // and memory-light; each key is attempted at most once per session.
  watch(
    s => [s.photos],
    ({ photos }) => {
      const pending = photos.filter(p => p.format.category === "raw" && !rawThumbKeys.has(p.key))
      if (pending.length === 0) return

      let cancelled = false
      let cursor = 0
      const worker = async () => {
        while (!cancelled && cursor < pending.length) {
          const p = pending[cursor++]
          if (rawThumbKeys.has(p.key) || rawThumbQueue.has(p.key)) continue
          rawThumbQueue.add(p.key)
          try {
            const url = await coreConfig().decoder?.rawThumbnail(p.file)
            if (cancelled) {
              if (url) emit({ type: "urlRevoked", url })
            } else {
              rawThumbKeys.add(p.key) // done (even if no preview) — don't retry
              if (url) set(s => ({ rawThumbUrls: new Map(s.rawThumbUrls).set(p.key, url) }))
            }
          } catch {
            rawThumbKeys.add(p.key)
          } finally {
            rawThumbQueue.delete(p.key)
          }
        }
      }
      void Promise.all(Array.from({ length: Math.min(3, pending.length) }, () => worker()))

      return () => {
        cancelled = true
      }
    }
  )

  // === FOLDER MANAGEMENT ===
  const addFolder = async (name: string): Promise<boolean> => {
    const root = rootHandle
    if (!root) {
      setError({ code: "toast.pickFolderFirst" })
      return false
    }
    const { folders } = get()

    const rawName = name.trim() || `Folder ${folders.length + 1}`

    const validation = validateFolderName(rawName)
    if (!validation.ok) {
      refuse(validation)
      return false
    }
    const folderName = validation.name

    if (folders.some(f => f.name.toLowerCase() === folderName.toLowerCase())) {
      refuse({ code: "toast.folderExists", params: { name: folderName } })
      return false
    }

    tell("loading", "toast.creatingFolder", "folder")

    try {
      // A directory that is already there is not a NATA sort folder (those are in `folders`): never adopt it.
      const taken = await root.getDirectoryHandle(folderName).then(
        () => true,
        () => false
      )
      if (taken) {
        refuse({ code: "toast.folderDirExists", params: { name: folderName } })
        return false
      }
      const dirHandle = await root.getDirectoryHandle(folderName, {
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

      folderDirHandles.set(newFolder.id, dirHandle)
      const updatedFolders = [...folders, newFolder]
      set({ folders: updatedFolders, error: null })

      await updateDatabaseFolders(root, updatedFolders)
      scheduleCollectionSync(root)

      tell("success", "toast.folderCreated", "folder", { name: folderName })
      return true
    } catch (err) {
      tell("error", "toast.folderCreateFailed", "folder")
      setError({ code: "toast.folderCreateError", params: { error: errorMessage(err) } })
      return false
    } finally {
      clearNotice()
    }
  }

  // Assign a custom sort-shortcut to a folder (or clear it with null). The key is
  // validated against reserved app keys and other folders before it is applied.
  const setFolderShortcut = async (folderId: string, rawKey: string | null) => {
    const root = rootHandle
    const { folders } = get()
    if (!root || !folders.some(f => f.id === folderId)) return

    let nextKey: string | null = null
    if (rawKey !== null) {
      const result = validateShortcut(rawKey, folders, folderId)
      if (!result.ok) {
        refuse(result)
        return
      }
      nextKey = result.key
    }

    const updatedFolders = folders.map(f => (f.id === folderId ? { ...f, shortcut: nextKey } : f))
    set({ folders: updatedFolders, error: null })

    try {
      await updateDatabaseFolders(root, updatedFolders)
      if (nextKey) tell("success", "toast.shortcutChanged", "folder", { key: nextKey.toUpperCase() })
      else tell("success", "toast.shortcutCleared", "folder")
    } catch {
      tell("error", "toast.shortcutSaveFailed", "folder")
    } finally {
      clearNotice()
    }
  }

  const setFolderColor = async (folderId: string, color: string) => {
    const root = rootHandle
    const { folders } = get()
    if (!root || !folders.some(f => f.id === folderId)) return
    const updatedFolders = folders.map(f => (f.id === folderId ? { ...f, color: normalizeFolderColor(color) } : f))
    set({ folders: updatedFolders })
    try {
      await updateDatabaseFolders(root, updatedFolders)
    } catch {
      tell("error", "toast.colorSaveFailed", "folder")
    }
  }

  // === SHARED CATALOG: the entry of a file that NATA moved (a cut, or its undo) follows it ===
  const trackCatalogMoves = (root: FolderPort, moves: Move[]) => {
    if (moves.length === 0) return
    // The marks follow the file at once; the photo is at the root again when `to` is its own name.
    set(s => {
      const m = new Map(s.marksByPath)
      for (const mv of moves) {
        const marks = m.get(mv.from)
        m.delete(mv.from)
        if (marks) m.set(mv.to, marks)
      }
      return { marksByPath: m }
    })
    set(s => {
      const next = { ...s.movedPaths }
      for (const mv of moves) {
        if (mv.to === mv.key) delete next[mv.key]
        else next[mv.key] = mv.to
      }
      return { movedPaths: next }
    })
    catalogMoves = (async () => {
      const records: { from: string; to: string; file: File }[] = []
      for (const m of moves) {
        try {
          records.push({ from: m.from, to: m.to, file: await m.handle.getFile() })
        } catch {
          // A file that cannot be read now is left out; the next open finds it by fingerprint.
        }
      }
      notice(await trackMoves(root, records))
    })()
  }

  const removeFolder = async (folderId: string): Promise<boolean> => {
    const root = rootHandle
    const { folders, photos, movedPaths, moveMode } = get()
    const folder = folders.find(f => f.id === folderId)
    if (!folder || !root) return false

    tell("loading", "toast.deletingFolder", "folder")

    try {
      // Only NATA's files go; a folder with anything else in it stays on disk.
      let cleared: ClearedFolder | null = null
      try {
        const dir = await root.getDirectoryHandle(folder.name)
        const prefix = `${folder.name}/`
        const cutNames = new Set(
          Object.values(movedPaths)
            .filter(p => p.startsWith(prefix))
            .map(p => p.slice(prefix.length))
        )
        cleared = await clearSortFolder(root, dir, moveMode, cutNames)
      } catch (err) {
        // Already gone is fine; anything else must not be reported as a deletion.
        if (!(err instanceof DOMException && err.name === "NotFoundError")) throw err
      }
      if (cleared) {
        for (const name of cleared.deleted) dropPaths.add(`${folder.name}/${name}`)
        // Only photos a cut moved have a path of their own (`Folder/name`); the others are at the root.
        const byPath = new Map(
          photos.flatMap(p => (movedPaths[p.key] ? [[movedPaths[p.key], p.key] as const] : []))
        )
        const back = cleared.moved.map(m => ({
          key: byPath.get(`${folder.name}/${m.from}`) ?? m.to,
          from: `${folder.name}/${m.from}`,
          to: m.to,
          handle: m.handle
        }))
        trackCatalogMoves(root, back)
        const handles = new Map(back.map(m => [m.key, m.handle]))
        if (handles.size > 0)
          set(s => ({
            photos: s.photos.map(p => (handles.has(p.key) ? { ...p, handle: handles.get(p.key)! } : p))
          }))
      }

      folderDirHandles.delete(folderId)

      const updatedFolders = folders.filter(f => f.id !== folderId)
      set({ folders: updatedFolders })

      // Drop mappings + undo entries pointing at the removed folder.
      set(s => {
        const updated: SortedMapping = {}
        for (const [k, v] of Object.entries(s.sortedPhotos)) {
          if (v !== folderId) updated[k] = v
        }
        return { sortedPhotos: updated }
      })
      set(s => ({ undoStack: s.undoStack.filter(e => !e.items.some(it => it.folderId === folderId)) }))
      // A filter on the removed folder would show nothing: drop it from the filter.
      const { filter } = get()
      if (filter.folders.includes(folderId))
        setFilter({ ...filter, folders: filter.folders.filter(id => id !== folderId) })

      await updateDatabaseFolders(root, updatedFolders)
      removedCollections.add(folderId)
      scheduleCollectionSync(root)

      if (cleared && cleared.kept > 0)
        tell("info", "toast.folderKept", "folder", { name: folder.name, count: cleared.kept })
      else tell("success", "toast.folderDeleted", "folder", { name: folder.name })
      return true
    } catch (err) {
      tell("error", "toast.folderDeleteFailed", "folder")
      setError({ code: "toast.folderDeleteError", params: { error: errorMessage(err) } })
      return false
    } finally {
      clearNotice()
    }
  }

  const resolveCatalogAmbiguity = async (id: string, path: string | null) => {
    const root = rootHandle
    set(s => ({ catalogAmbiguities: s.catalogAmbiguities.filter(a => a.id !== id) }))
    if (!root) return
    try {
      notice(await resolveAmbiguity(root, id, path))
    } catch (err) {
      console.warn("[Catalog] could not save the choice:", err)
      notice("failed")
    }
  }

  const deferCatalogAmbiguities = () => set({ catalogAmbiguities: [] })

  // Another app's changes to the folder collections: the disk follows them, then the project is read again.
  const applyCollectionChanges = async () => {
    const root = rootHandle
    const { collectionPlan: plan, folders, moveMode, sortedPhotos, currentIndex, photos } = get()
    if (!root || !plan) return
    set({ collectionPlan: null })
    tell("loading", "toast.collectionsApplying", "folder")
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
      foldersNow = nextFolders
      for (const id of res.removedFolderIds) removedCollections.add(id)
      collectionsReady = true
      await runCollectionSync(root)
    } catch (err) {
      console.warn("[Catalog] could not apply the collection changes:", err)
      failed++
    } finally {
      clearNotice()
    }
    await openProject(async () => root)
    if (failed > 0) tell("error", "toast.collectionsPartial", "folder", { count: failed })
    else tell("success", "toast.collectionsApplied", "folder")
  }

  const pathOf = (s: SessionState, photo: PhotoFile) => s.movedPaths[photo.key] ?? photo.name

  const setFilter = (next: CatalogFilter) => {
    const s = get()
    const nextVisible = visibleIndices(s.photos, next, selectCatalogMarks(s), s.sortedPhotos)
    set({ filter: next, pinned: NO_PINNED })
    if (s.projectId) saveFilter(s.projectId, next)
    // The selection and the current photo follow what stays in view.
    set(cur => {
      const keep = new Set(nextVisible.map(i => s.photos[i].key))
      const kept = new Set([...cur.selectedKeys].filter(k => keep.has(k)))
      return kept.size === cur.selectedKeys.size ? {} : { selectedKeys: kept }
    })
    if (!nextVisible.includes(s.currentIndex)) {
      const to = stepVisible(nextVisible, s.currentIndex, 1) ?? stepVisible(nextVisible, s.currentIndex, -1)
      if (to !== null) set({ currentIndex: to })
    }
  }

  // Writes the same marks patch to the given photos: shown at once, then written to the catalog.
  const commitMarks = (targets: PhotoFile[], patch: Partial<Marks>): Promise<CatalogWrite | "failed"> => {
    const root = rootHandle!
    const s = get()
    const files = targets.map(p => ({
      path: pathOf(s, p),
      file: p.file,
      marks: { ...(s.marksByPath.get(pathOf(s, p)) ?? NO_MARKS), ...patch }
    }))
    // Marked photos that leave the filter stay in view until the user moves on.
    if (isFiltering(s.filter)) set({ pinned: new Set(targets.map(p => p.key)) })
    set(cur => {
      const m = new Map(cur.marksByPath)
      // A file with no mark left has no entry, as in what `loadMarks` reads back from the catalog.
      for (const f of files) {
        if (f.marks.rating || f.marks.colorLabel || f.marks.flag) m.set(f.path, f.marks)
        else m.delete(f.path)
      }
      return { marksByPath: m }
    })
    return writeMarks(root, files).then(result => {
      notice(result)
      if (result === "readonly" || result === "corrupt") set({ catalogWritable: false })
      if (result !== "written") void loadMarks(root).then(m => rootHandle === root && set({ marksByPath: m }))
      return result
    })
  }

  const applyCatalogAction = (action: CatalogAction) => {
    const s = get()
    const root = rootHandle
    const current = s.photos[s.currentIndex]
    if (!root || !current || !s.catalogWritable) return
    const targets = s.selectedKeys.size > 0 ? s.photos.filter(p => s.selectedKeys.has(p.key)) : [current]
    // One decision for the whole selection, taken from the photo in view (else the first selected).
    const lead = targets.find(p => p.key === current.key) ?? targets[0]
    const next = applyAction(selectCatalogMarks(s).get(lead.key) ?? NO_MARKS, action)
    const patch: Partial<Marks> =
      action.kind === "rating"
        ? { rating: next.rating }
        : action.kind === "label"
          ? { colorLabel: next.colorLabel }
          : { flag: next.flag }
    void commitMarks(targets, patch)
  }

  const setMarksOf = (keys: readonly string[], patch: Partial<Marks>) => {
    const s = get()
    const wanted = new Set(keys)
    const targets = s.photos.filter(p => wanted.has(p.key))
    if (!rootHandle || targets.length === 0 || !s.catalogWritable) return Promise.resolve("skipped" as const)
    return commitMarks(targets, patch)
  }

  // === FILE OPERATIONS ===
  // Shared core for single sort and batch sort: copy/move each photo into
  // `target`, then apply ONE batched state update + ONE undo entry.
  const assignManyToTarget = async (
    requested: number[],
    target: { id: string; name: string; dirHandle: FolderPort },
    mode: MoveMode,
    opts: { advance: boolean; onProgress?: (done: number, total: number) => void }
  ): Promise<AssignResult> => {
    const root = rootHandle
    const state = get()
    const { photos, currentIndex, movedPaths } = state
    const visible = selectVisible(state)
    // A photo already being sorted is skipped: key auto-repeat or a double-click would otherwise
    // run the same copy/move twice (a duplicate log entry, and a spurious failure when moving).
    const indices = requested.filter(i => photos[i] && !sortingSet.has(photos[i].key))
    if (!root || indices.length === 0) return { ok: 0, failed: 0 }
    for (const i of indices) sortingSet.add(photos[i].key)
    set({ sortingKeys: new Set(sortingSet) })

    const isBatch = indices.length > 1
    if (isBatch) tell("loading", "toast.processingBatch", "file", { count: indices.length })
    else
      tell("loading", mode === "cut" ? "toast.moving" : "toast.copying", "file", {
        name: photos[indices[0]]?.name ?? ""
      })

    try {
      const assignedDelta: SortedMapping = {}
      const handleUpdates = new Map<string, FileHandlePort>()
      const ops: SortOperation[] = []
      const undoItems: UndoItem[] = []
      const catalogMovesNow: Move[] = []

      for (const idx of indices) {
        const photo = photos[idx]
        if (!photo) continue
        try {
          const { createdName, handle } = await applyAssign(photo, target.dirHandle, mode, root)
          assignedDelta[photo.key] = target.id
          if (mode === "cut") {
            handleUpdates.set(photo.key, handle)
            catalogMovesNow.push({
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
      trackCatalogMoves(root, catalogMovesNow)

      if (handleUpdates.size > 0) {
        set(s => ({
          photos: s.photos.map(p => (handleUpdates.has(p.key) ? { ...p, handle: handleUpdates.get(p.key)! } : p))
        }))
      }
      // Functional update + a merge-based DB write so overlapping assigns
      // (rapid keying + navigation) never clobber each other's mappings.
      set(s => ({ sortedPhotos: { ...s.sortedPhotos, ...assignedDelta } }))
      if (ops.length > 0) set(s => ({ operations: [...s.operations, ...ops] }))
      if (undoItems.length > 0) {
        set(s => ({
          undoStack: [...s.undoStack.slice(-(MAX_UNDO - 1)), { items: undoItems, anchorIndex: indices[0] }]
        }))
      }

      let newIndex = currentIndex
      // Stay on a photo that failed so the user sees it and can retry, rather than skipping past it.
      if (opts.advance && failCount === 0) {
        const last = indices[indices.length - 1]
        newIndex = stepVisible(visible, last, 1) ?? last
        set({ currentIndex: newIndex, pinned: NO_PINNED })
      }
      setError(failCount > 0 ? { code: "toast.processFailed", params: { count: failCount } } : null)

      await updateDatabaseAfterOperation(root, {
        sortedPatch: assignedDelta,
        currentIndex: newIndex,
        operations: ops,
        totalPhotos: photos.length
      })
      if (okCount > 0) scheduleCollectionSync(root)

      emit({ type: "haptic", kind: okCount > 0 ? "success" : "error" })
      const kind = okCount > 0 ? "success" : "error"
      if (!isBatch) {
        if (okCount > 0) tell(kind, "toast.singleDone", "file", { name: photos[indices[0]]?.name ?? "" })
        else tell(kind, "toast.singleFail", "file")
      } else if (failCount) tell(kind, BATCH_WITH_FAILED, "file", { ok: okCount, fail: failCount })
      else tell(kind, "toast.batchProcessed", "file", { ok: okCount })
      return { ok: okCount, failed: failCount }
    } catch (err) {
      console.warn("[Hook] assign failed:", err)
      tell("error", "toast.singleFail", "file")
      return { ok: 0, failed: indices.length }
    } finally {
      for (const i of indices) sortingSet.delete(photos[i].key)
      set({ sortingKeys: new Set(sortingSet) })
      clearNotice()
    }
  }

  // The sort folder and its directory for an id (the directory may be only in the handles kept here).
  const targetOf = (folderId: string) => {
    const folder = get().folders.find(f => f.id === folderId)
    const dirHandle = folder?.dirHandle || folderDirHandles.get(folderId)
    return folder && dirHandle ? { id: folder.id, name: folder.name, dirHandle } : null
  }

  const assignPhotoToFolder = async (photoIndex: number, folderId: string) => {
    const target = targetOf(folderId)
    if (!target) {
      setError({ code: "toast.targetFolderNotFound" })
      return
    }
    await assignManyToTarget([photoIndex], target, get().moveMode, { advance: true })
  }

  const batchAssignToFolder = async (folderId: string) => {
    const target = targetOf(folderId)
    if (!target) {
      setError({ code: "toast.targetFolderNotFound" })
      return
    }
    const indices = selectSelectedIndices(get())
    if (indices.length === 0) return
    await assignManyToTarget(indices, target, get().moveMode, { advance: false })
    set({ selectedKeys: new Set() })
    selectionAnchor = null
  }

  const sortPhotosTo = async (
    keys: readonly string[],
    folderId: string,
    mode: MoveMode,
    onProgress?: (done: number, total: number) => void
  ): Promise<AssignResult> => {
    const target = targetOf(folderId)
    if (!target) {
      setError({ code: "toast.targetFolderNotFound" })
      return { ok: 0, failed: keys.length }
    }
    const wanted = new Set(keys)
    const indices = get().photos.flatMap((p, i) => (wanted.has(p.key) ? [i] : []))
    return assignManyToTarget(indices, target, mode, { advance: false, onProgress })
  }

  const undoLastOperation = async (): Promise<boolean> => {
    const { undoStack, folders, photos } = get()
    const entry = undoStack[undoStack.length - 1]
    const root = rootHandle
    // A second Ctrl+Z while one is in flight would undo the same entry twice.
    if (!entry || !root || undoing) return false
    undoing = true

    tell("loading", "toast.undoing", "file")

    try {
      const removedKeys: string[] = []
      const handleUpdates = new Map<string, FileHandlePort>()
      const catalogMovesNow: Move[] = []
      let failed = 0

      // Reverse order so collision-suffixed names unwind cleanly.
      for (const item of entry.items.toReversed()) {
        // A step of a removed folder is dropped with the folder, so its directory is always known here.
        const targetDir = folders.find(f => f.id === item.folderId)?.dirHandle as FolderPort
        try {
          if (item.mode === "cut") {
            const movedHandle = await targetDir.getFileHandle(item.createdName)
            await moveFileHandle(movedHandle, root, item.photoName, targetDir, item.createdName)
            const restored = await root.getFileHandle(item.photoName)
            handleUpdates.set(item.photoKey, restored)
            catalogMovesNow.push({
              key: item.photoKey,
              from: `${targetDir.name}/${item.createdName}`,
              to: item.photoName,
              handle: restored
            })
          } else {
            // Copy: just delete the duplicate that was created (and the catalog entry made for it).
            await targetDir.removeEntry(item.createdName)
            dropPaths.add(`${targetDir.name}/${item.createdName}`)
          }
          removedKeys.push(item.photoKey)
        } catch (err) {
          console.warn("[Hook] undo item failed:", err)
          failed++
        }
      }

      trackCatalogMoves(root, catalogMovesNow)
      if (handleUpdates.size > 0) {
        set(s => ({
          photos: s.photos.map(p => (handleUpdates.has(p.key) ? { ...p, handle: handleUpdates.get(p.key)! } : p))
        }))
      }
      const removedSet = new Set(removedKeys)
      set(s => {
        const next: SortedMapping = {}
        for (const [k, v] of Object.entries(s.sortedPhotos)) if (!removedSet.has(k)) next[k] = v
        return { sortedPhotos: next }
      })
      set(s => ({ undoStack: s.undoStack.slice(0, -1) }))
      set({ currentIndex: Math.min(entry.anchorIndex, Math.max(photos.length - 1, 0)) })
      setError(failed > 0 ? { code: "toast.undoPartialFail", params: { count: failed } } : null)

      await updateDatabaseAfterOperation(root, {
        removedKeys,
        currentIndex: entry.anchorIndex,
        totalPhotos: photos.length
      })
      scheduleCollectionSync(root)

      if (entry.items.length > 1) tell("success", "toast.undoBatch", "file", { count: entry.items.length })
      else tell("success", "toast.undoSingle", "file", { name: entry.items[0]?.photoName ?? "" })
      return true
    } catch (err) {
      console.warn("[Hook] undo failed:", err)
      tell("error", "toast.undoFailed", "file")
      return false
    } finally {
      undoing = false
      clearNotice()
    }
  }

  // Moving on lets a photo that left the filter go (at the end there is nowhere to go, so it stays).
  const navigatePhoto = (direction: NavigationDirection) => {
    const s = get()
    const to = stepVisible(selectVisible(s), s.currentIndex, direction === "next" ? 1 : -1)
    if (to === null) return
    set({ currentIndex: to, pinned: NO_PINNED })
  }

  const goToIndex = (index: number) =>
    set(s => ({ currentIndex: Math.max(0, Math.min(index, s.photos.length - 1)), pinned: NO_PINNED }))

  const jumpToNextUnsorted = () => {
    const s = get()
    const visible = selectVisible(s)
    // Only photos in view, going round from the current one.
    const n = visible.length
    if (n === 0) return
    const start = visible.findIndex(i => i > s.currentIndex)
    for (let offset = 0; offset < n; offset++) {
      const i = visible[((start === -1 ? 0 : start) + offset) % n]
      const p = s.photos[i]
      if (p && !s.sortedPhotos[p.key]) {
        set({ currentIndex: i, pinned: NO_PINNED })
        return
      }
    }
  }

  // === MULTI-SELECT ===
  const toggleSelect = (photoIndex: number) => {
    const photo = get().photos[photoIndex]
    if (!photo) return
    selectionAnchor = photoIndex
    set(s => {
      const next = new Set(s.selectedKeys)
      if (next.has(photo.key)) next.delete(photo.key)
      else next.add(photo.key)
      return { selectedKeys: next }
    })
  }

  const selectOnly = (photoIndex: number) => {
    const photo = get().photos[photoIndex]
    if (!photo) return
    selectionAnchor = photoIndex
    set(s => ({
      selectedKeys: s.selectedKeys.size === 1 && s.selectedKeys.has(photo.key) ? new Set() : new Set([photo.key])
    }))
  }

  const selectRangeTo = (photoIndex: number) => {
    const state = get()
    const { photos } = state
    const anchor = selectionAnchor ?? photoIndex
    const lo = Math.min(anchor, photoIndex)
    const hi = Math.max(anchor, photoIndex)
    const target = photos[photoIndex]
    const visibleSet = new Set(selectVisible(state))
    set(s => {
      // Toggle: if the clicked photo is already selected, deselect the whole
      // range; otherwise select it. Repeating shift-click flips it back.
      const shouldSelect = target ? !s.selectedKeys.has(target.key) : true
      const next = new Set(s.selectedKeys)
      for (let i = lo; i <= hi; i++) {
        const p = photos[i]
        if (!p || !visibleSet.has(i)) continue
        if (shouldSelect) next.add(p.key)
        else next.delete(p.key)
      }
      return { selectedKeys: next }
    })
    selectionAnchor = photoIndex
  }

  const clearSelection = () => {
    set({ selectedKeys: new Set() })
    selectionAnchor = null
  }

  // Toggle: select every photo, or clear if they are all already selected.
  const toggleSelectAll = () => {
    const state = get()
    const visible = selectVisible(state)
    set(s => ({
      selectedKeys:
        s.selectedKeys.size >= visible.length ? new Set() : new Set(visible.map(i => state.photos[i].key))
    }))
    selectionAnchor = null
  }

  // Recreate a photo's object URL after an <img> load error. A fresh URL forces
  // the browser to re-fetch/re-decode (some large images fail the first decode).
  const recreatePreviewUrl = (photoKey: string) =>
    set(s => ({
      photos: s.photos.map(p => {
        if (p.key !== photoKey || !p.format.previewable) return p
        emit({ type: "photoUrlDropped", photo: p })
        return { ...p }
      })
    }))

  const retryRawDecode = (photoKey: string) => {
    failedRawDecodes.delete(photoKey)
    rawEmbeddedDone.delete(photoKey)
    rawSoft.delete(photoKey)
    rawFullKeys.delete(photoKey)
    set(s => ({ rawFailedKeys: new Set(failedRawDecodes), rawRetryTick: s.rawRetryTick + 1 }))
  }

  const setMoveMode = async (mode: MoveMode) => {
    set({ moveMode: mode })
    if (rootHandle) {
      await updateDatabaseMode(rootHandle, mode)
    }
  }

  const actions: SessionActions = {
    clearError: () => setError(null),
    resolveCatalogAmbiguity,
    deferCatalogAmbiguities,
    recoverCatalog: recoverDamagedCatalog,
    dismissCatalogDamage,
    applyCatalogAction,
    setMarksOf,
    applyCollectionChanges,
    openFolder,
    openRecentProject,
    renameProject,
    closeProject,
    addFolder,
    removeFolder,
    setFolderColor,
    setFolderShortcut,
    assignPhotoToFolder,
    undoLastOperation,
    sortPhotosTo,
    reloadExternal,
    keepMine,
    getRootHandle: () => rootHandle,
    setFilter,
    navigatePhoto,
    goToIndex,
    jumpToNextUnsorted,
    recreatePreviewUrl,
    retryRawDecode,
    requestFullRaw,
    setMoveMode,
    toggleSelect,
    selectOnly,
    selectRangeTo,
    clearSelection,
    toggleSelectAll,
    batchAssignToFolder,
    windowFocused
  }

  return {
    getState: get,
    subscribe: store.subscribe,
    actions,
    subscribeEvents: listener => {
      eventListeners.add(listener)
      return () => {
        eventListeners.delete(listener)
      }
    },
    flush: store.flush,
    dispose: () => {
      revokeAllUrls()
      persistMetadata.flush()
      cancelCollectionSync()
      store.dispose()
    }
  }
}
