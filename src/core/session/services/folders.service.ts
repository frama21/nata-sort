// FOLDER MANAGEMENT: the sort folders of the project: add, remove, colour and shortcut.
import { FOLDER_COLORS, normalizeFolderColor, type SortFolder, type SortedMapping } from "../../project/index.ts"
import { updateDatabaseFolders } from "../../db/index.ts"
import { clearSortFolder, type ClearedFolder } from "../../files/index.ts"
import { validateFolderName, validateShortcut } from "../../folders/index.ts"
import { errorMessage } from "../helpers/index.ts"
import type { SessionContext } from "../types/index.ts"
import type { createCatalogMovesService } from "./catalog-moves.service.ts"
import type { createCollectionSyncService } from "./collection-sync.service.ts"
import type { createMarksService } from "./marks.service.ts"
import type { createNoticeService } from "./notice.service.ts"

/**
 * Makes the folders service of a session.
 * @param ctx - What the services of the session share.
 * @param deps - The services it uses.
 * @param deps.notices - The notice service.
 * @param deps.collectionSync - The folder-collection service.
 * @param deps.catalogMoves - Follows the files a removal moves back.
 * @param deps.marks - Where the filter is set.
 * @returns The folder actions.
 */
export const createFoldersService = (
  ctx: SessionContext,
  deps: {
    notices: ReturnType<typeof createNoticeService>
    collectionSync: ReturnType<typeof createCollectionSyncService>
    catalogMoves: ReturnType<typeof createCatalogMovesService>
    marks: ReturnType<typeof createMarksService>
  }
) => {
  const { get, set, rt } = ctx
  const { tell, clearNotice, setError, refuse } = deps.notices
  const { scheduleCollectionSync } = deps.collectionSync
  const { trackCatalogMoves } = deps.catalogMoves
  const { setFilter } = deps.marks

  const addFolder = async (name: string): Promise<boolean> => {
    const root = rt.rootHandle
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

      rt.folderDirHandles.set(newFolder.id, dirHandle)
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
    const root = rt.rootHandle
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
    const root = rt.rootHandle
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

  const removeFolder = async (folderId: string): Promise<boolean> => {
    const root = rt.rootHandle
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
        for (const name of cleared.deleted) rt.dropPaths.add(`${folder.name}/${name}`)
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

      rt.folderDirHandles.delete(folderId)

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
      rt.removedCollections.add(folderId)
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

  return { addFolder, setFolderShortcut, setFolderColor, removeFolder }
}
