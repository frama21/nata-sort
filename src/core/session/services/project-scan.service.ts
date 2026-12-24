// SCANNING A FOLDER: which photos are in it, and in which order (by capture date, oldest first).
import {
  extractMetadata,
  getFileFormatInfo,
  isSupportedImage,
  parseCaptureDate,
  type PhotoMetadata
} from "../../media/index.ts"
import type { FolderPort } from "../../ports/index.ts"
import { METADATA_CONCURRENCY, type PhotoFile } from "../../project/index.ts"
import type { createNoticeService } from "./notice.service.ts"

/**
 * Makes the scan service of a session.
 * @param deps - The notice service.
 * @param deps.tell - Says how far the reading of the dates is.
 * @returns Listing the photos of a folder and ordering them.
 */
export const createProjectScanService = (deps: { tell: ReturnType<typeof createNoticeService>["tell"] }) => {
  const { tell } = deps

  // Scan directory for images (top level only).
  const scanPhotos = async (dirHandle: FolderPort, cachedMeta: Record<string, PhotoMetadata>) => {
    const imageFiles: PhotoFile[] = []
    let index = 0
    let unreadable = 0
    const unsupported: string[] = []
    for await (const entry of dirHandle.values()) {
      if (entry.kind === "file" && !isSupportedImage(entry.name)) unsupported.push(entry.name)
      else if (entry.kind === "file") {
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
    return { imageFiles, unreadable, unsupported }
  }

  // EXTRACT CAPTURE DATES (concurrent) to order photos chronologically. Only files without cached metadata are read
  // (header-only), and the cache makes subsequent opens of the same folder instant. Sorts `imageFiles` in place.
  const orderByCaptureDate = async (imageFiles: PhotoFile[], cache: Record<string, PhotoMetadata>) => {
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
    return nextMetaMap
  }

  return { scanPhotos, orderByCaptureDate }
}
