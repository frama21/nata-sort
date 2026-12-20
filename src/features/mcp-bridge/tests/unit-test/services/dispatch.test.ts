import { describe, expect, it, vi } from "bun:test"

import { MAX_NAMES } from "../../../constants"
import { McpFailure, busyReason } from "../../../helpers"
import { runCall } from "../../../services"
import type { McpHost } from "../../../types"
import type { Marks } from "@/core/catalog"

const photo = (key: string) => ({ key, name: key }) as unknown as McpHost["photos"][number]
const FOLDERS = [
  { id: "f-good", name: "Good", shortcut: "1", color: "red", createdAt: 1, dirHandle: null },
  { id: "f-bad", name: "Bad", shortcut: null, color: "blue", createdAt: 2, dirHandle: null }
]

const makeHost = (over: Partial<McpHost> = {}): McpHost => ({
  projectName: "Trip",
  projectId: "p1",
  photos: ["a.jpg", "b.jpg", "c.jpg", "d.jpg"].map(photo),
  folders: FOLDERS,
  sortedPhotos: { "a.jpg": "f-good" },
  catalogMarks: new Map<string, Marks>([
    ["a.jpg", { rating: 5, colorLabel: "red", flag: "pick" }],
    ["b.jpg", { rating: 3, colorLabel: null, flag: null }],
    ["c.jpg", { rating: 4, colorLabel: null, flag: "reject" }]
  ]),
  catalogWritable: true,
  moveMode: "copy",
  canUndo: true,
  isLoading: false,
  sortingKeys: new Set(),
  collectionPlan: null,
  catalogAmbiguities: [],
  addFolder: vi.fn(async () => true),
  removeFolder: vi.fn(async () => true),
  setMoveMode: vi.fn(async () => {}),
  undoLastOperation: vi.fn(async () => true),
  sortPhotosTo: vi.fn(async (keys: readonly string[]) => ({ ok: keys.length, failed: 0 })),
  setMarksOf: vi.fn(async () => "written" as const),
  ...over
})

const run = (host: McpHost, method: string, params: Record<string, unknown> = {}) =>
  runCall(host, method, params, () => {})
const fails = async (p: Promise<unknown>, code: McpFailure["code"]) => {
  const err = await p.then(
    () => null,
    (e: unknown) => e
  )
  expect(err).toBeInstanceOf(McpFailure)
  expect((err as McpFailure).code).toBe(code)
  return (err as McpFailure).message
}

describe("reads", () => {
  it("get_status counts photos, sorted and folders", async () => {
    expect(await run(makeHost(), "get_status")).toMatchObject({
      project: "Trip",
      photos: 4,
      sorted: 1,
      unsorted: 3,
      folders: 2,
      move_mode: "copy",
      can_undo: true,
      busy: null
    })
  })

  it("list_folders counts photos per folder", async () => {
    expect(await run(makeHost(), "list_folders")).toMatchObject({
      total: 2,
      folders: [
        { name: "Good", photos: 1, shortcut: "1" },
        { name: "Bad", photos: 0 }
      ]
    })
  })

  it("list_photos filters and leaves unset fields out", async () => {
    const host = makeHost()
    expect(await run(host, "list_photos", { min_rating: 4 })).toMatchObject({
      total: 2,
      photos: [
        { name: "a.jpg", folder: "Good", rating: 5, label: "red", flag: "pick" },
        { name: "c.jpg", rating: 4, flag: "reject" }
      ]
    })
    expect((await run(host, "list_photos", { unsorted: true })) as { total: number }).toMatchObject({ total: 3 })
    expect((await run(host, "list_photos", { flag: "none" })) as { photos: { name: string }[] }).toMatchObject({
      photos: [{ name: "b.jpg" }, { name: "d.jpg" }]
    })
    expect(await run(host, "list_photos", { folder: "good" })).toMatchObject({ total: 1 })
    expect(await run(host, "list_photos", { limit: 1, offset: 1 })).toMatchObject({
      total: 4,
      offset: 1,
      photos: [{ name: "b.jpg" }]
    })
  })

  it("shows a hex label as stored, and filters by custom", async () => {
    const marks = new Map<string, Marks>([
      ["a.jpg", { rating: 0, colorLabel: "#14b8a6", flag: null }],
      ["b.jpg", { rating: 0, colorLabel: "red", flag: null }]
    ])
    const host = makeHost({ catalogMarks: marks })
    expect(await run(host, "list_photos", { label: "custom" })).toMatchObject({
      total: 1,
      photos: [{ name: "a.jpg", label: "#14b8a6" }]
    })
    expect(await run(host, "list_photos", { label: "red" })).toMatchObject({
      total: 1,
      photos: [{ name: "b.jpg" }]
    })
  })

  it("rejects bad parameters", async () => {
    const host = makeHost()
    await fails(run(host, "list_photos", { min_rating: 9 }), "INVALID")
    await fails(run(host, "list_photos", { label: "pink" }), "INVALID")
    await fails(run(host, "list_photos", { limit: 5000 }), "INVALID")
    await fails(run(host, "list_photos", { flag: ["pick"] }), "INVALID")
    await fails(run(host, "nope"), "INVALID")
    await fails(run(host, "__proto__"), "INVALID")
    await fails(run(host, "toString"), "INVALID")
  })

  it("is NO_PROJECT without a project", async () => {
    await fails(run(makeHost({ projectName: null }), "list_photos"), "NO_PROJECT")
  })
})

describe("set_marks", () => {
  it("passes explicit values, not toggles", async () => {
    const host = makeHost()
    expect(
      await run(host, "set_marks", { photos: ["a.jpg", "b.jpg"], rating: 0, label: "none", flag: "reject" })
    ).toMatchObject({ updated: 2 })
    expect(host.setMarksOf).toHaveBeenCalledWith(["a.jpg", "b.jpg"], {
      rating: 0,
      colorLabel: null,
      flag: "reject"
    })
  })
  it("sets a preset or a canonical hex label, and rejects any other text", async () => {
    const host = makeHost()
    await run(host, "set_marks", { photos: ["a.jpg"], label: "#14b8a6" })
    expect(host.setMarksOf).toHaveBeenLastCalledWith(["a.jpg"], { colorLabel: "#14b8a6" })
    await run(host, "set_marks", { photos: ["a.jpg"], label: "blue" })
    expect(host.setMarksOf).toHaveBeenLastCalledWith(["a.jpg"], { colorLabel: "blue" })
    const untouched = makeHost()
    for (const bad of ["#14B8A6", "#fff", "#14b8a6ff", "14b8a6", "pink", "custom", "", 3, null])
      await fails(run(untouched, "set_marks", { photos: ["a.jpg"], label: bad }), "INVALID")
    expect(untouched.setMarksOf).not.toHaveBeenCalled()
  })
  it("validates", async () => {
    const host = makeHost()
    await fails(run(host, "set_marks", { photos: ["a.jpg"] }), "INVALID")
    await fails(run(host, "set_marks", { photos: ["a.jpg"], rating: 6 }), "INVALID")
    await fails(run(host, "set_marks", { photos: [], rating: 1 }), "INVALID")
    await fails(run(host, "set_marks", { photos: ["nope.jpg"], rating: 1 }), "NOT_FOUND")
    await fails(run(host, "set_marks", { photos: Array(MAX_NAMES + 1).fill("a.jpg"), rating: 1 }), "INVALID")
    expect(host.setMarksOf).not.toHaveBeenCalled()
  })
  it("fails when the catalog is read-only or the write did not happen", async () => {
    await fails(run(makeHost({ catalogWritable: false }), "set_marks", { photos: ["a.jpg"], rating: 1 }), "FAILED")
    await fails(
      run(makeHost({ setMarksOf: vi.fn(async () => "corrupt" as const) }), "set_marks", {
        photos: ["a.jpg"],
        rating: 1
      }),
      "FAILED"
    )
  })
})

describe("plan_sort and sort_photos", () => {
  it("plans names, leaving out photos already in the folder", async () => {
    expect(await run(makeHost(), "plan_sort", { photos: ["a.jpg", "b.jpg"], folder: "good" })).toEqual({
      folder: "Good",
      mode: "copy",
      matched: 2,
      already_in_folder: 1,
      will_sort: 1,
      names: ["b.jpg"]
    })
  })
  it("plans by filter and takes the app's mode unless one is given", async () => {
    const host = makeHost({ moveMode: "cut" })
    expect(await run(host, "plan_sort", { where: { min_rating: 3 }, folder: "Bad" })).toMatchObject({
      mode: "cut",
      will_sort: 3
    })
    expect(await run(host, "plan_sort", { where: { unsorted: true }, folder: "Bad", mode: "copy" })).toMatchObject(
      { mode: "copy", will_sort: 3 }
    )
  })
  it("sorts through the existing action with the planned photos and the mode", async () => {
    const host = makeHost()
    const progress = vi.fn()
    host.sortPhotosTo = vi.fn(async (keys, _folder, _mode, onProgress) => {
      onProgress?.(1, keys.length)
      return { ok: keys.length, failed: 0 }
    })
    expect(
      await runCall(host, "sort_photos", { photos: ["b.jpg", "c.jpg"], folder: "Bad", mode: "cut" }, progress)
    ).toEqual({ sorted: 2, failed: 0, folder: "Bad", mode: "cut" })
    expect(host.sortPhotosTo).toHaveBeenCalledWith(["b.jpg", "c.jpg"], "f-bad", "cut", expect.any(Function))
    expect(progress).toHaveBeenCalledWith(0.5, "1 of 2")
  })
  it("does nothing when everything is already there", async () => {
    const host = makeHost()
    expect(await run(host, "sort_photos", { photos: ["a.jpg"], folder: "Good" })).toMatchObject({ sorted: 0 })
    expect(host.sortPhotosTo).not.toHaveBeenCalled()
  })
  it("NOT_FOUND for a folder or photo that is not there; INVALID without a choice of photos", async () => {
    const host = makeHost()
    await fails(run(host, "sort_photos", { photos: ["a.jpg"], folder: "Nope" }), "NOT_FOUND")
    await fails(run(host, "sort_photos", { photos: ["x.jpg"], folder: "Good" }), "NOT_FOUND")
    await fails(run(host, "sort_photos", { folder: "Good" }), "INVALID")
    await fails(run(host, "sort_photos", { folder: "Good", photos: ["b.jpg"], where: {} }), "INVALID")
    await fails(run(host, "sort_photos", { photos: ["b.jpg"], folder: "Good", mode: "move" }), "INVALID")
    expect(host.sortPhotosTo).not.toHaveBeenCalled()
  })
  it("FAILED when no photo could be sorted", async () => {
    await fails(
      run(makeHost({ sortPhotosTo: vi.fn(async () => ({ ok: 0, failed: 1 })) }), "sort_photos", {
        photos: ["b.jpg"],
        folder: "Good"
      }),
      "FAILED"
    )
  })
})

describe("folders, mode and undo", () => {
  it("create_folder checks the name first", async () => {
    const host = makeHost()
    expect(await run(host, "create_folder", { name: " Maybe " })).toEqual({ created: "Maybe" })
    expect(host.addFolder).toHaveBeenCalledWith("Maybe")
    await fails(run(host, "create_folder", { name: "good" }), "INVALID")
    await fails(run(host, "create_folder", { name: "a/b" }), "INVALID")
    await fails(run(host, "create_folder", { name: "CON" }), "INVALID")
    await fails(run(host, "create_folder", { name: "" }), "INVALID")
    await fails(run(makeHost({ addFolder: vi.fn(async () => false) }), "create_folder", { name: "X" }), "FAILED")
  })
  it("delete_folder previews with dry_run and deletes through removeFolder", async () => {
    const host = makeHost()
    expect(await run(host, "delete_folder", { name: "good", dry_run: true })).toEqual({ name: "Good", photos: 1 })
    expect(host.removeFolder).not.toHaveBeenCalled()
    expect(await run(host, "delete_folder", { name: "Good" })).toEqual({ deleted: "Good" })
    expect(host.removeFolder).toHaveBeenCalledWith("f-good")
    await fails(run(host, "delete_folder", { name: "Nope" }), "NOT_FOUND")
  })
  it("set_move_mode and undo", async () => {
    const host = makeHost()
    expect(await run(host, "set_move_mode", { mode: "cut" })).toEqual({ move_mode: "cut" })
    expect(host.setMoveMode).toHaveBeenCalledWith("cut")
    await fails(run(host, "set_move_mode", { mode: "move" }), "INVALID")
    expect(await run(host, "undo")).toEqual({ undone: true })
    await fails(run(makeHost({ canUndo: false }), "undo"), "NOT_FOUND")
    await fails(run(makeHost({ undoLastOperation: vi.fn(async () => false) }), "undo"), "FAILED")
  })
})

describe("hostile parameters and failing actions", () => {
  it.each([["text"], [5], [null], [["a.jpg"]]])("refuses where = %j", async where => {
    const message = await fails(run(makeHost(), "plan_sort", { where, folder: "Good" }), "INVALID")
    expect(message).toBe("where must be an object")
  })

  it("refuses a where.folder that is not text", async () => {
    await fails(run(makeHost(), "plan_sort", { where: { folder: { a: 1 } }, folder: "Good" }), "INVALID")
  })

  it("refuses names that are not text or too long, and a folder name over 200 characters", async () => {
    const host = makeHost()
    await fails(run(host, "plan_sort", { photos: [5], folder: "Good" }), "INVALID")
    await fails(run(host, "plan_sort", { photos: ["a.jpg"], folder: "g".repeat(201) }), "INVALID")
    await fails(run(host, "plan_sort", { photos: ["a.jpg"], folder: 5 }), "INVALID")
    await fails(run(host, "plan_sort", { photos: "a.jpg", folder: "Good" }), "INVALID")
  })

  it("names the first five missing photos and counts the rest", async () => {
    const photos = ["m1", "m2", "m3", "m4", "m5", "m6", "m7"]
    const message = await fails(run(makeHost(), "plan_sort", { photos, folder: "Good" }), "NOT_FOUND")
    expect(message).toBe('No photo named "m1", "m2", "m3", "m4", "m5" and 2 more')
  })

  it("plans each photo once when a name is repeated", async () => {
    expect(await run(makeHost(), "plan_sort", { photos: ["b.jpg", "b.jpg"], folder: "Good" })).toMatchObject({
      matched: 1,
      will_sort: 1
    })
  })

  it("delete_folder is FAILED when NATA could not delete it", async () => {
    await fails(
      run(makeHost({ removeFolder: vi.fn(async () => false) }), "delete_folder", { name: "Good" }),
      "FAILED"
    )
  })

  it("reports progress as 1 when there is nothing to count", async () => {
    const progress = vi.fn()
    const host = makeHost({
      sortPhotosTo: vi.fn(async (_keys, _folder, _mode, onProgress) => {
        onProgress?.(0, 0)
        return { ok: 1, failed: 0 }
      })
    })
    await runCall(host, "sort_photos", { photos: ["b.jpg"], folder: "Good" }, progress)
    expect(progress).toHaveBeenCalledWith(1, "0 of 0")
  })
})

describe("BUSY", () => {
  it.each<[string, Partial<McpHost>]>([
    ["loading", { isLoading: true }],
    ["sorting", { sortingKeys: new Set(["a.jpg"]) }],
    ["a pending collection change", { collectionPlan: {} as McpHost["collectionPlan"] }],
    ["an unanswered catalog question", { catalogAmbiguities: [{} as McpHost["catalogAmbiguities"][number]] }]
  ])("refuses changes while %s", async (_why, over) => {
    const host = makeHost(over)
    for (const [m, p] of [
      ["set_marks", { photos: ["a.jpg"], rating: 1 }],
      ["sort_photos", { photos: ["b.jpg"], folder: "Good" }],
      ["create_folder", { name: "New" }],
      ["delete_folder", { name: "Good" }],
      ["undo", {}],
      ["set_move_mode", { mode: "copy" }]
    ] as const)
      await fails(run(host, m, p), "BUSY")
    // reading is always fine
    await run(host, "list_photos")
    await run(host, "plan_sort", { photos: ["b.jpg"], folder: "Good" })
  })

  it("refuses changes while a modal dialog is open, and allows them after", async () => {
    const dialog = document.createElement("div")
    dialog.dataset.modal = "true"
    document.body.append(dialog)
    const host = makeHost()
    expect(busyReason(host)).toMatch(/dialog/)
    await fails(run(host, "undo"), "BUSY")
    dialog.remove()
    expect(busyReason(host)).toBeNull()
    expect(await run(host, "undo")).toEqual({ undone: true })
  })
})
