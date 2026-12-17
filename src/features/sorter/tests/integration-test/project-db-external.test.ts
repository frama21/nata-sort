import { beforeEach, describe, expect, it, vi } from "bun:test"

import { MemoryDirectoryHandle, MemoryFileHandle } from "@/test/global-mocks/file-system"
import {
  acceptDbOnDisk,
  dbChangedOutside,
  holdDbAutosave,
  initProjectDatabase,
  updateDatabaseFolders,
  updateDatabaseMetadata
} from "../../services/project-db.service"

const DB = ".nata-sort-db.json"

// The in-memory file has no stable modification time: give each write its own, and let a test "edit outside".
let clock = 1000
const modified = new WeakMap<MemoryFileHandle, number>()

describe("database changed outside NATA", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    holdDbAutosave(false)
    vi.spyOn(MemoryFileHandle.prototype, "getFile").mockImplementation(async function (this: MemoryFileHandle) {
      return new File([await this.text()], this.name, { lastModified: modified.get(this) ?? 1 })
    })
    const create = MemoryFileHandle.prototype.createWritable
    vi.spyOn(MemoryFileHandle.prototype, "createWritable").mockImplementation(async function (
      this: MemoryFileHandle
    ) {
      const writable = await create.call(this)
      const close = writable.close
      writable.close = async () => {
        await close()
        modified.set(this, ++clock)
      }
      return writable
    })
  })

  const externalEdit = (dir: MemoryDirectoryHandle) => {
    const file = dir.files.get(DB)!
    modified.set(file, ++clock)
  }

  it("is not a change before the project is read, nor after NATA's own reads and writes", async () => {
    const dir = new MemoryDirectoryHandle()
    expect(await dbChangedOutside(dir.asHandle())).toBe(false)
    await initProjectDatabase(dir.asHandle())
    expect(await dbChangedOutside(dir.asHandle())).toBe(false)
    await updateDatabaseFolders(dir.asHandle(), [])
    expect(await dbChangedOutside(dir.asHandle())).toBe(false)
  })

  it("sees a change made by someone else, until Keep mine accepts it", async () => {
    const dir = new MemoryDirectoryHandle()
    await initProjectDatabase(dir.asHandle())
    externalEdit(dir)
    expect(await dbChangedOutside(dir.asHandle())).toBe(true)
    await acceptDbOnDisk(dir.asHandle())
    expect(await dbChangedOutside(dir.asHandle())).toBe(false)
  })

  it("a reload (a new init) takes the file on disk as known", async () => {
    const dir = new MemoryDirectoryHandle()
    await initProjectDatabase(dir.asHandle())
    externalEdit(dir)
    await initProjectDatabase(dir.asHandle())
    expect(await dbChangedOutside(dir.asHandle())).toBe(false)
  })

  it("holds NATA's own background saves while the banner is up, but not what the user does", async () => {
    const dir = new MemoryDirectoryHandle()
    await initProjectDatabase(dir.asHandle())
    holdDbAutosave(true)
    await updateDatabaseMetadata(dir.asHandle(), { "a.jpg": { fileSize: 1 } as never })
    expect(JSON.parse(await dir.files.get(DB)!.text()).metadataCache).toEqual({})
    await updateDatabaseFolders(dir.asHandle(), [
      { id: "f", name: "Keep", shortcut: null, color: "red", createdAt: 1, dirHandle: null }
    ])
    expect(JSON.parse(await dir.files.get(DB)!.text()).folders).toHaveLength(1)
    holdDbAutosave(false)
    await updateDatabaseMetadata(dir.asHandle(), { "a.jpg": { fileSize: 1 } as never })
    expect(Object.keys(JSON.parse(await dir.files.get(DB)!.text()).metadataCache)).toEqual(["a.jpg"])
  })
})
