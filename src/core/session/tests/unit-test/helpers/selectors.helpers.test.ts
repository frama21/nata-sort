import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import type { PhotoFile } from "@/core/project"
import type { Marks } from "@/core/catalog"
import { NO_FILTER } from "../../../constants"
import {
  selectCanUndo,
  selectCatalogMarks,
  selectCurrentFolder,
  selectCurrentPhoto,
  selectFolderMeta,
  selectOperationStats,
  selectSelectedIndices,
  selectVisible
} from "../../../helpers"
import type { SessionState } from "../../../types"

const photo = (key: string) => ({ key, name: key }) as unknown as PhotoFile
const base = {
  photos: [photo("a"), photo("b")],
  currentIndex: 0,
  folders: [{ id: "f1", name: "Keep", color: "bg-folder-1", shortcut: null, createdAt: 1, dirHandle: null }],
  sortedPhotos: { a: "f1" },
  operations: [
    { photoName: "a", folderId: "f1", folderName: "Keep", mode: "copy", success: true, timestamp: 1 },
    { photoName: "b", folderId: "f1", folderName: "Keep", mode: "copy", success: false, timestamp: 2 }
  ],
  undoStack: [],
  filter: NO_FILTER,
  pinned: new Set<string>(),
  marksByPath: new Map<string, Marks>([["b", { rating: 3, colorLabel: null, flag: null }]]),
  movedPaths: { a: "Keep/a" },
  selectedKeys: new Set(["b"])
} as unknown as SessionState

describe("session selectors", () => {
  it("finds marks by where the photo is now, and gives the same answer again for the same inputs", () => {
    const marks = selectCatalogMarks(base)
    expect([...marks.keys()]).toEqual(["b"])
    expect(selectCatalogMarks({ ...base, currentIndex: 1 })).toBe(marks)
    expect(selectCatalogMarks({ ...base, marksByPath: new Map() })).not.toBe(marks)
  })

  it("lists what is in view, the folder of the photo in view, the stats, the undo state and the selection", () => {
    expect(selectVisible(base)).toEqual([0, 1])
    expect(selectVisible({ ...base, filter: { ...NO_FILTER, rating: 3 } })).toEqual([1])
    expect(selectCurrentPhoto(base)?.key).toBe("a")
    expect(selectCurrentPhoto({ ...base, currentIndex: 9 })).toBeNull()
    expect(selectCurrentFolder(base)).toEqual({ name: "Keep", color: "bg-folder-1" })
    expect(selectCurrentFolder({ ...base, currentIndex: 1 })).toBeNull()
    expect(selectCurrentFolder({ ...base, photos: [] })).toBeNull()
    expect(selectFolderMeta(base, undefined)).toBeNull()
    expect(selectFolderMeta(base, "nope")).toBeNull()
    expect(selectOperationStats(base)).toEqual({ success: 1, failed: 1, total: 2 })
    expect(selectCanUndo(base)).toBe(false)
    expect(selectSelectedIndices(base)).toEqual([1])
  })
})
