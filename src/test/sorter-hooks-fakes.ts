// Fakes for the `useSessionFacade` tests: a project folder with the parts of the File System Access API the hook
// reads (`values()`, permissions, `isSameEntry`, a file's modification time), and the modules that need a real
// browser (RAW decoding, IndexedDB) replaced by in-memory versions. The sorter services and utilities stay real
// and run on the fake folder; a test that needs one of them to fail sets `overrides.<name>`.
import { vi } from "bun:test"
import { useStatusStore } from "@/shared/stores/status.store"
import { configureCore, type DecoderPort } from "@/core/ports"
import { mockModule } from "./mock-module"
import { MemoryDirectoryHandle, MemoryFileHandle } from "./global-mocks/file-system"

let clock = 1_700_000_000_000

/** A file whose modification time moves forward on every write, as a real file's does. */
export class FakeFile extends MemoryFileHandle {
  mtime = ++clock

  override async getFile(): Promise<File> {
    return new File([await super.getFile()], this.name, { lastModified: this.mtime })
  }

  override async createWritable() {
    const writable = await super.createWritable()
    return {
      write: writable.write,
      close: async () => {
        await writable.close()
        this.mtime = ++clock
      }
    }
  }
}

type PermissionResult = "granted" | "denied" | "prompt"

/** A folder that lists its entries and answers permission questions. */
export class FakeDir extends MemoryDirectoryHandle {
  permission: PermissionResult = "granted"
  /** What `requestPermission` answers when the folder is not granted yet. */
  requested: PermissionResult = "granted"

  override async getFileHandle(name: string, options?: { create?: boolean }): Promise<MemoryFileHandle> {
    const existing = this.files.get(name)
    if (existing) return existing
    if (!options?.create) throw new DOMException(`${name} not found`, "NotFoundError")
    return this.addFile(name, "")
  }

  override async getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<MemoryDirectoryHandle> {
    const existing = this.dirs.get(name)
    if (existing) return existing
    if (!options?.create) throw new DOMException(`${name} not found`, "NotFoundError")
    return this.addDir(name)
  }

  override addFile(name: string, content: string): FakeFile {
    const file = new FakeFile(name, new Blob([content]))
    this.files.set(name, file)
    return file
  }

  addDir(name: string): FakeDir {
    const dir = new FakeDir(name)
    this.dirs.set(name, dir)
    return dir
  }

  async *values() {
    yield* [...this.files.values()]
    yield* [...this.dirs.values()]
  }

  async isSameEntry(other: unknown) {
    return other === this
  }

  async queryPermission() {
    return this.permission
  }

  async requestPermission() {
    this.permission = this.requested
    return this.permission
  }
}

/** The directory handle type the app expects. */
export const asDir = (dir: FakeDir) => dir as unknown as FileSystemDirectoryHandle

type Fn = (...args: never[]) => unknown

/** What a test replaces for one call: the named function of a mocked module. Cleared by `resetFakes()`. */
export const overrides: Record<string, Fn | undefined> = {}

/** Capture dates of the default `extractMetadata`, by file name (ISO text); the rest has none. */
export const captureDates: Record<string, string> = {}

/** Names the default RAW decoders fail for. */
export const rawFails = {
  preview: new Set<string>(),
  thumb: new Set<string>(),
  previewThrows: new Set<string>(),
  /** Names whose embedded preview is small (not sharp): only a `full` decode gives a sharp one. */
  soft: new Set<string>()
}

/** The recent-projects list the replaced service keeps (the real one uses IndexedDB). */
export const recents = new Map<string, Record<string, unknown>>()

export const resetFakes = () => {
  for (const key of Object.keys(overrides)) delete overrides[key]
  for (const key of Object.keys(captureDates)) delete captureDates[key]
  rawFails.preview.clear()
  rawFails.thumb.clear()
  rawFails.previewThrows.clear()
  rawFails.soft.clear()
  recents.clear()
}

// A replacement that calls `overrides[name]` when a test set one, else the real function.
const through = (name: string, real: Fn): Fn => ((...args: never[]) => (overrides[name] ?? real)(...args)) as Fn

const delegate = (real: Record<string, unknown>, names: string[]) =>
  Object.fromEntries(names.map(name => [name, through(name, real[name] as Fn)]))

/**
 * Installs the module replacements. Call once at the top of a test file, before importing the hook.
 * Bun's module registry is per file under `--parallel` (which `bun run test` uses), so nothing is put back.
 */
export async function installHookFakes(): Promise<void> {
  // The platform's RAW decoder is a port the engine is handed; the tests hand it a fake.
  configureCore({
    decoder: {
      rawDimensions: async () => null,
      decodeRaw: through("decodeRawImage", (async (file: File, opts?: { full?: boolean }) => {
        if (rawFails.previewThrows.has(file.name)) throw new Error("decode crashed")
        if (rawFails.preview.has(file.name)) return null
        if (opts?.full) return { url: `blob:full-${file.name}`, sharp: true }
        return { url: `blob:preview-${file.name}`, sharp: !rawFails.soft.has(file.name) }
      }) as Fn) as unknown as DecoderPort["decodeRaw"],
      rawThumbnail: through("decodeRawThumbnail", (async (file: File) => {
        if (rawFails.thumb.has(file.name)) throw new Error("no thumbnail")
        return file.name.includes("nothumb") ? null : `blob:thumb-${file.name}`
      }) as Fn) as unknown as (file: File) => Promise<string | null>
    }
  })
  await mockModule("@/core/media/services/metadata.service", () => ({
    extractMetadata: through("extractMetadata", (async (file: File) => ({
      fileSize: file.size,
      megapixels: 2,
      dimensions: { width: 1600, height: 1200 },
      isVideo: false,
      ...(captureDates[file.name] ? { dateTaken: captureDates[file.name] } : {})
    })) as Fn)
  }))
  await mockModule("@/core/project/recent/services/recent.service", () => ({
    listRecentProjects: through("listRecentProjects", (async () => [...recents.values()]) as Fn),
    getRecentProject: through("getRecentProject", (async (id: string) => recents.get(id)) as Fn),
    saveRecentProject: through("saveRecentProject", (async (handle: FakeDir, photoCount: number) => {
      const id = `recent-${handle.name}`
      const old = recents.get(id)
      recents.set(id, {
        id,
        name: old?.renamed ? old.name : handle.name,
        ...(old?.renamed ? { renamed: true } : {}),
        photoCount,
        updatedAt: Date.now(),
        handle
      })
      return id
    }) as Fn)
  }))
  await mockModule("@/core/project/catalog/services/catalog.service", real =>
    delegate(real as Record<string, unknown>, ["readCatalog", "hasValidBackup"])
  )
  await mockModule("@/core/project/catalog/stores/catalog.store", real =>
    delegate(real as Record<string, unknown>, ["recoverCatalog"])
  )
  await mockModule("@/core/project/catalog/stores/track.store", real =>
    delegate(real as Record<string, unknown>, ["reconcileOnOpen", "resolveAmbiguity", "trackMoves"])
  )
  await mockModule("@/core/project/collections/stores/collections.store", real =>
    delegate(real as Record<string, unknown>, ["syncFolderCollections"])
  )
  await mockModule("@/core/project/collections/stores/collections-apply.store", real =>
    delegate(real as Record<string, unknown>, ["applyCollectionPlan"])
  )
  await mockModule("@/core/project/collections/helpers/collections.helpers", real =>
    delegate(real as Record<string, unknown>, ["planCollectionSync"])
  )
  await mockModule("@/core/project/catalog/services/marks.service", real =>
    delegate(real as Record<string, unknown>, ["loadMarks"])
  )
  await mockModule("@/core/project/catalog/stores/marks.store", real =>
    delegate(real as Record<string, unknown>, ["writeMarks"])
  )
  await mockModule("@/core/project/db/stores/db-session.store", real =>
    delegate(real as Record<string, unknown>, ["dbChangedOutside"])
  )
  await mockModule("@/core/project/db/stores/project-db.store", real =>
    delegate(real as Record<string, unknown>, [
      "initProjectDatabase",
      "updateDatabaseAfterOperation",
      "updateDatabaseFolders",
      "updateDatabaseMode",
      "updateDatabaseMetadata",
      "updateDatabaseCollections"
    ])
  )
}

/** A spy for `console.warn`/`console.error`, which the hook's failure paths use. */
export const silenceConsole = () => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
  vi.spyOn(console, "error").mockImplementation(() => {})
}

/**
 * Records every status message the app shows (the store keeps only the newest three).
 * @returns The messages in order, and `stop()` to unsubscribe.
 */
export const recordStatuses = () => {
  const log: { type: string; message: string }[] = []
  const seen = new Set<string>()
  useStatusStore.setState({ statuses: [] })
  const stop = useStatusStore.subscribe(state => {
    for (const s of state.statuses) {
      if (seen.has(s.id)) continue
      seen.add(s.id)
      log.push({ type: s.type, message: s.message })
    }
  })
  return { log, messages: () => log.map(s => s.message), stop }
}

/** A project folder holding the named files (the content of each is its name). */
export const makeProject = (names: string[], name = "Trip") => {
  const dir = new FakeDir(name)
  for (const n of names) dir.addFile(n, `content of ${n}`)
  return dir
}

export const DB_FILE = ".nata-sort-db.json"

/** A sort folder row as the project database stores it. */
export const folderRow = (id: string, name: string, shortcut: string | null = null) => ({
  id,
  name,
  shortcut,
  color: "bg-folder-1",
  createdAt: 1
})

/** The text of a valid project database, with `over` replacing fields. */
export const dbJson = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    version: "2.0",
    folders: [],
    sortedPhotos: {},
    moveMode: "copy",
    currentIndex: 0,
    operations: [],
    metadataCache: {},
    stats: { totalPhotos: 0, sortedCount: 0, successOperations: 0, failedOperations: 0 },
    timestamp: 1,
    ...over
  })

/** The project database a folder holds now. */
export const readDb = async (dir: FakeDir) => JSON.parse(await dir.files.get(DB_FILE)!.text())
