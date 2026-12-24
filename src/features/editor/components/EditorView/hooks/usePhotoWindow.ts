import { useEffect, useState } from "react"

import { needsDecoder } from "@/core/media"
import { AHEAD, navWindow } from "@/core/session"
import { photoUrl, retainPhotoUrls } from "@/shared/lib/photo-url"
import type { ViewMode } from "@/shared/stores/view-mode.store"
import type { FileSystemHook } from "@/shared/types/file-system.types"

import { BIG_PHOTO_MP, FILMSTRIP_KEPT } from "../constants"
import type { EditorModel, PhotoWindow } from "../types"

/**
 * Prepares the photos around the current one: the preview URLs the viewer decodes ahead, the small thumbnail
 * a far jump to a RAW shows while its preview is made, and which preview URLs are let go.
 * @param fs - The session controller.
 * @param model - What the editor derived from the session.
 * @param viewMode - Single or grid (the grid keeps every URL).
 * @returns What the viewer is given.
 */
export const usePhotoWindow = (fs: FileSystemHook, model: EditorModel, viewMode: ViewMode): PhotoWindow => {
  const { currentPhoto, visible } = model
  // Images are worth decoding ahead; video is not, and a decoded format has no URL until it is decoded.
  const previewUrlAt = (index: number | null) => {
    const p = index === null ? undefined : fs.photos[index]
    return p && p.format.category !== "video" ? photoUrl(p) : null
  }
  // The window around the current photo, most urgent first (the current one is already on screen).
  // A decoded photo takes 4 bytes a pixel (24 MP is about 96 MB) and the browser keeps little decoded image data, so for
  // big photos a longer window only makes decodes fight the one in view: they look one ahead, as before.
  const lookahead = (currentPhoto?.metadata?.megapixels ?? 0) >= BIG_PHOTO_MP ? 1 : AHEAD
  const windowIndices = navWindow(visible, fs.currentIndex, fs.navDirection, lookahead)
  const warmUrls = windowIndices
    .slice(1)
    .map(previewUrlAt)
    .filter((u): u is string => u !== null)
  // Preview URLs are let go outside what is on screen: the window the viewer prepares, and the filmstrip cells around
  // the current photo (they show the same URL, so the browser decodes each photo once). Only when the window moves
  // or the photos change.
  const windowKey = windowIndices.join(",")
  const { photos } = fs
  const at = visible.indexOf(fs.currentIndex)
  useEffect(() => {
    // The grid's cells show the same URLs; they all stay while it is open.
    if (viewMode === "grid") return
    const keep = new Set<File>()
    for (const i of windowKey.split(",")) {
      const p = photos[Number(i)]
      if (p) keep.add(p.file)
    }
    if (at >= 0)
      for (let k = Math.max(0, at - FILMSTRIP_KEPT); k <= Math.min(visible.length - 1, at + FILMSTRIP_KEPT); k++) {
        const file = photos[visible[k]]?.file
        if (file) keep.add(file)
      }
    retainPhotoUrls(keep)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `visible` is a new array each render; its length and `at` say when it matters
  }, [windowKey, photos, at, visible.length, viewMode])
  // A far jump (more than one place in the list, or to or from a photo out of view) to a RAW shows its small thumbnail
  // while the preview is still being made. A step to the next photo keeps the previous one on screen instead.
  const position = visible.indexOf(fs.currentIndex)
  const [lastPosition, setLastPosition] = useState(position)
  const [farJump, setFarJump] = useState(false)
  if (position !== lastPosition) {
    setLastPosition(position)
    setFarJump(position < 0 || lastPosition < 0 || Math.abs(position - lastPosition) > 1)
  }
  const placeholderUrl =
    farJump && currentPhoto && needsDecoder(currentPhoto.format)
      ? (fs.rawThumbUrls.get(currentPhoto.key) ?? null)
      : null

  return { warmUrls, warmOnce: lookahead > 1, placeholderUrl }
}
