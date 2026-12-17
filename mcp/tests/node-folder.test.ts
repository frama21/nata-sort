import "../../src/test/node-env.ts"
import { mkdtemp, mkdir, readFile, readdir, rm, stat, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, afterEach, beforeEach, describe, expect, it } from "bun:test"

import { catalogStatus, type Catalog } from "../../src/core/project/catalog/catalog.ts"
import {
  hasValidBackup,
  readCatalog,
  recoverCatalog,
  updateCatalog
} from "../../src/core/project/catalog/catalog.service.ts"
import { loadMarks, writeMarks } from "../../src/core/project/catalog/marks.service.ts"
import { configureCore, resetCore } from "../../src/core/ports/config.ts"
import type { FileHandlePort, FileWriter, FolderPort } from "../../src/core/ports/folder.types.ts"
import { nodeFolder } from "../node-folder.ts"

let base: string
let root: string
let n = 0
beforeEach(async () => {
  base ??= await mkdtemp(join(tmpdir(), "nata-folder-"))
  root = join(base, `case-${n++}`)
  await mkdir(root)
})
afterAll(() => rm(base, { recursive: true, force: true }))

const errorOf = async (run: () => Promise<unknown>) => {
  try {
    await run()
  } catch (err) {
    return err as Error
  }
  throw new Error("did not fail")
}
const names = async (dir: FolderPort) => {
  const out: string[] = []
  for await (const e of dir.values()) out.push(`${e.kind}:${e.name}`)
  return out.sort()
}
const put = async (
  file: FileHandlePort,
  data: Parameters<Awaited<ReturnType<FileHandlePort["createWritable"]>>["write"]>[0]
) => {
  const w = await file.createWritable()
  await w.write(data)
  await w.close()
}

describe("names", () => {
  it.each(["", ".", "..", "a/b", "a\\b", "a\0b"])(
    "rejects %j with a TypeError, as the browser does",
    async bad => {
      const dir = nodeFolder(root)
      for (const run of [
        () => dir.getFileHandle(bad),
        () => dir.getFileHandle(bad, { create: true }),
        () => dir.getDirectoryHandle(bad, { create: true }),
        () => dir.removeEntry(bad)
      ])
        expect(await errorOf(run)).toBeInstanceOf(TypeError)
      expect(await errorOf(() => dir.move!(bad))).toBeInstanceOf(TypeError)
    }
  )
  it("takes the folder's own name from its path", () => {
    expect(nodeFolder(root).name).toBe(`case-${n - 1}`)
    expect(nodeFolder(root).kind).toBe("directory")
  })
})

describe("getFileHandle and getDirectoryHandle", () => {
  it("is a NotFoundError for what is missing and not created", async () => {
    const dir = nodeFolder(root)
    for (const run of [() => dir.getFileHandle("a.jpg"), () => dir.getDirectoryHandle("Keep")]) {
      const err = await errorOf(run)
      expect(err).toBeInstanceOf(DOMException)
      expect(err.name).toBe("NotFoundError")
    }
  })
  it("creates an empty file or folder, and finds an existing one without touching it", async () => {
    const dir = nodeFolder(root)
    const file = await dir.getFileHandle("a.txt", { create: true })
    expect([file.kind, file.name, (await file.getFile()).size]).toEqual(["file", "a.txt", 0])
    await writeFile(join(root, "a.txt"), "kept")
    expect((await (await dir.getFileHandle("a.txt", { create: true })).getFile()).size).toBe(4)
    const sub = await dir.getDirectoryHandle("Keep", { create: true })
    expect([sub.kind, sub.name]).toEqual(["directory", "Keep"])
    await writeFile(join(root, "Keep", "x"), "x")
    expect(await names(await dir.getDirectoryHandle("Keep", { create: true }))).toEqual(["file:x"])
  })
  it("is a TypeMismatchError for the wrong kind, and for a symlink (never followed)", async () => {
    const dir = nodeFolder(root)
    await mkdir(join(root, "Keep"))
    await writeFile(join(root, "a.txt"), "a")
    await symlink(join(root, "a.txt"), join(root, "link"))
    for (const run of [
      () => dir.getFileHandle("Keep"),
      () => dir.getDirectoryHandle("a.txt"),
      () => dir.getFileHandle("link"),
      () => dir.getDirectoryHandle("link", { create: true })
    ])
      expect((await errorOf(run)).name).toBe("TypeMismatchError")
  })
  it("is a NotFoundError when the folder itself is gone, and never makes it again", async () => {
    const dir = nodeFolder(join(root, "gone"))
    expect((await errorOf(() => dir.getFileHandle("a", { create: true }))).name).toBe("NotFoundError")
    expect((await errorOf(() => dir.getDirectoryHandle("a", { create: true }))).name).toBe("NotFoundError")
    expect((await errorOf(() => dir.values()[Symbol.asyncIterator]().next())).name).toBe("NotFoundError")
    await expect(stat(join(root, "gone"))).rejects.toBeTruthy()
  })
  it("passes on a failure that is not 'missing'", async () => {
    const err = await errorOf(() => nodeFolder(root).getFileHandle("x".repeat(300)))
    expect(err.name).not.toBe("NotFoundError")
    expect((err as NodeJS.ErrnoException).code).toBe("ENAMETOOLONG")
  })
})

describe("values", () => {
  it("yields files and folders, and no symlink", async () => {
    await writeFile(join(root, "a.jpg"), "a")
    await mkdir(join(root, "Keep"))
    await symlink(join(root, "a.jpg"), join(root, "link"))
    expect(await names(nodeFolder(root))).toEqual(["directory:Keep", "file:a.jpg"])
  })
})

describe("getFile", () => {
  it("gives a File with the name, size, mtime and content", async () => {
    await writeFile(join(root, "a.jpg"), "hello world")
    const handle = await nodeFolder(root).getFileHandle("a.jpg")
    const file = await handle.getFile()
    expect(file).toBeInstanceOf(File)
    expect([file.name, file.size]).toEqual(["a.jpg", 11])
    expect(Math.abs(file.lastModified - (await stat(join(root, "a.jpg"))).mtimeMs)).toBeLessThan(2000)
    expect(await file.text()).toBe("hello world")
    expect(await file.slice(6, 11).text()).toBe("world")
  })
  it("is a NotFoundError once the file is gone", async () => {
    await writeFile(join(root, "a.jpg"), "a")
    const handle = await nodeFolder(root).getFileHandle("a.jpg")
    await rm(join(root, "a.jpg"))
    expect((await errorOf(() => handle.getFile())).name).toBe("NotFoundError")
  })
})

describe("createWritable", () => {
  it("replaces the content only on close, atomically, leaving no temporary file", async () => {
    await writeFile(join(root, "a.txt"), "old")
    const handle = await nodeFolder(root).getFileHandle("a.txt")
    const w = await handle.createWritable()
    await w.write("new ")
    expect(await readFile(join(root, "a.txt"), "utf8")).toBe("old")
    await w.write(new Blob(["blob "]))
    await w.write(new TextEncoder().encode("view ").buffer as ArrayBuffer)
    await w.write(new Uint8Array(new TextEncoder().encode("xxviewxx").buffer, 2, 4))
    await w.write("é")
    await w.close()
    expect(await readFile(join(root, "a.txt"), "utf8")).toBe("new blob view viewé")
    expect(await readdir(root)).toEqual(["a.txt"])
  })
  it("starts from empty by default and keeps the data when asked, overwriting from the start", async () => {
    await writeFile(join(root, "a.txt"), "0123456789")
    const handle = await nodeFolder(root).getFileHandle("a.txt")
    await put(handle, "ab")
    expect(await readFile(join(root, "a.txt"), "utf8")).toBe("ab")
    await writeFile(join(root, "a.txt"), "0123456789")
    const w = await handle.createWritable({ keepExistingData: true })
    await w.write("ab")
    await w.close()
    expect(await readFile(join(root, "a.txt"), "utf8")).toBe("ab23456789")
  })
  it("is a NotFoundError to keep the data of a file that is gone", async () => {
    await writeFile(join(root, "a.txt"), "x")
    const handle = await nodeFolder(root).getFileHandle("a.txt")
    await rm(join(root, "a.txt"))
    expect((await errorOf(() => handle.createWritable({ keepExistingData: true }))).name).toBe("NotFoundError")
    expect(await readdir(root)).toEqual([])
  })
  it("leaves the old file and no temporary one when the swap fails", async () => {
    await writeFile(join(root, "a.txt"), "old")
    const handle = await nodeFolder(root).getFileHandle("a.txt")
    const w = await handle.createWritable()
    await w.write("new")
    await rm(join(root, "a.txt"))
    await mkdir(join(root, "a.txt")) // a folder now sits where the file was
    await errorOf(() => w.close())
    expect(await readdir(root)).toEqual(["a.txt"])
    expect((await stat(join(root, "a.txt"))).isDirectory()).toBe(true)
  })
  it("a writer that is never closed changes nothing", async () => {
    await writeFile(join(root, "a.txt"), "old")
    const w = (await (await nodeFolder(root).getFileHandle("a.txt")).createWritable()) as FileWriter & {
      abort(): Promise<void>
    }
    await w.write("half")
    expect(await readFile(join(root, "a.txt"), "utf8")).toBe("old")
    // Abandoning it (abort, as the browser's writer has) releases the file and removes the temporary one.
    await w.abort()
    expect(await readdir(root)).toEqual(["a.txt"])
    expect(await readFile(join(root, "a.txt"), "utf8")).toBe("old")
  })
})

describe("removeEntry", () => {
  it("removes a file, an empty folder, and a full folder only when recursive", async () => {
    const dir = nodeFolder(root)
    await writeFile(join(root, "a.txt"), "a")
    await mkdir(join(root, "empty"))
    await mkdir(join(root, "full"))
    await writeFile(join(root, "full", "x"), "x")
    await dir.removeEntry("a.txt")
    await dir.removeEntry("empty")
    const err = await errorOf(() => dir.removeEntry("full"))
    expect(err).toBeInstanceOf(DOMException)
    expect(err.name).toBe("InvalidModificationError")
    expect(await readdir(root)).toEqual(["full"])
    await dir.removeEntry("full", { recursive: true })
    expect(await readdir(root)).toEqual([])
  })
  it("is a NotFoundError for what is not there, and removes a symlink without its target", async () => {
    const dir = nodeFolder(root)
    expect((await errorOf(() => dir.removeEntry("nope"))).name).toBe("NotFoundError")
    await writeFile(join(root, "a.txt"), "a")
    await symlink(join(root, "a.txt"), join(root, "link"))
    await dir.removeEntry("link")
    expect(await readdir(root)).toEqual(["a.txt"])
  })
  it("passes on a failure that is not 'missing'", async () => {
    const err = await errorOf(() => nodeFolder(root).removeEntry("x".repeat(300)))
    expect((err as NodeJS.ErrnoException).code).toBe("ENAMETOOLONG")
  })
})

describe("move", () => {
  it("renames the folder in place, and the folder follows", async () => {
    await writeFile(join(root, "a.txt"), "a")
    const dir = nodeFolder(root)
    await dir.move!("renamed")
    expect(dir.name).toBe("renamed")
    expect(await readFile(join(base, "renamed", "a.txt"), "utf8")).toBe("a")
    expect(await names(dir)).toEqual(["file:a.txt"])
    await rm(join(base, "renamed"), { recursive: true })
  })
  it("refuses a name that is taken", async () => {
    await mkdir(join(base, "taken"), { recursive: true })
    const err = await errorOf(() => nodeFolder(root).move!("taken"))
    expect(err.name).toBe("InvalidModificationError")
  })
})

describe("isSameEntry", () => {
  it("compares real paths, also through a symlink, and never matches a handle from elsewhere", async () => {
    await writeFile(join(root, "a.txt"), "a")
    await symlink(root, join(base, `alias-${n}`))
    const dir = nodeFolder(root)
    expect(await dir.isSameEntry!(nodeFolder(root))).toBe(true)
    expect(await dir.isSameEntry!(nodeFolder(join(base, `alias-${n}`)))).toBe(true)
    expect(await dir.isSameEntry!(nodeFolder(base))).toBe(false)
    const a = await dir.getFileHandle("a.txt")
    expect(await a.isSameEntry!(await dir.getFileHandle("a.txt"))).toBe(true)
    expect(await a.isSameEntry!(dir)).toBe(false)
    expect(await a.isSameEntry!({ kind: "file", name: "a.txt" })).toBe(false)
    expect(await a.isSameEntry!(null)).toBe(false)
  })
  it("is false when one of the two is gone", async () => {
    await writeFile(join(root, "a.txt"), "a")
    const dir = nodeFolder(root)
    const a = await dir.getFileHandle("a.txt")
    const b = await dir.getFileHandle("a.txt")
    await rm(join(root, "a.txt"))
    expect(await a.isSameEntry!(b)).toBe(false)
  })
})

describe("the engine's catalog code over a Node folder", () => {
  afterEach(resetCore)

  it("writes a catalog and a backup that match the schema, and reads the marks back", async () => {
    configureCore({ appVersion: "3.2.1" })
    const dir = nodeFolder(root)
    await writeFile(join(root, "a.jpg"), "image a")
    const file = await (await dir.getFileHandle("a.jpg")).getFile()
    const marks = { rating: 4, colorLabel: "red", flag: "pick" } as const

    expect(await writeMarks(dir, [{ path: "a.jpg", file, marks }])).toBe("written")
    const first = await readFile(join(root, ".creative-suite.json"), "utf8")
    expect(catalogStatus(first)).toBe("valid")
    const catalog = JSON.parse(first) as Catalog
    expect([catalog.revision, catalog.writer]).toEqual([1, { app: "nata-sort", version: "3.2.1" }])
    expect(Object.values(catalog.files)).toMatchObject([
      { path: "a.jpg", size: 7, ...marks, fp: expect.stringMatching(/^7:/) }
    ])
    expect(await loadMarks(dir)).toEqual(new Map([["a.jpg", marks]]))

    expect(await updateCatalog(dir, c => ({ ...c, ext: { mine: 1 } }))).toBe("written")
    const backup = await readFile(join(root, ".creative-suite.json.bak"), "utf8")
    expect(catalogStatus(backup)).toBe("valid")
    expect(backup).toBe(first)
    expect((JSON.parse(await readFile(join(root, ".creative-suite.json"), "utf8")) as Catalog).revision).toBe(2)
    expect(await hasValidBackup(dir)).toBe(true)
    expect((await readdir(root)).sort()).toEqual([".creative-suite.json", ".creative-suite.json.bak", "a.jpg"])
  })

  it("reports no catalog, and repairs a damaged one from the backup", async () => {
    const dir = nodeFolder(root)
    expect((await readCatalog(dir)).status).toBe("none")
    await updateCatalog(dir, c => c)
    await updateCatalog(dir, c => c) // the second write leaves the first as the backup
    await writeFile(join(root, ".creative-suite.json"), "{ damaged")
    expect((await readCatalog(dir)).status).toBe("corrupt")
    expect(await recoverCatalog(dir)).toBe("restored")
    expect(catalogStatus(await readFile(join(root, ".creative-suite.json"), "utf8"))).toBe("valid")
    expect((await readdir(root)).some(n => n.startsWith(".creative-suite.corrupt-"))).toBe(true)
  })
})
