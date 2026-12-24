// The vendored video engine (engines/video), loaded once in a worker.
import createNataVideo from "./engines/video/nata-video.mjs"
import type { NataVideo, OpenVideo, VideoSource } from "./engines/video/nata-video.mjs"

declare const FileReaderSync: { new (): { readAsArrayBuffer(blob: Blob): ArrayBuffer } }

let engine: Promise<NataVideo> | undefined

/**
 * The file as the engine reads it: slices, read in place; only in a worker.
 * @param file The video file.
 * @returns The source.
 */
export const fileSource = (file: File): VideoSource => {
  const reader = new FileReaderSync()
  return {
    size: file.size,
    read: (offset, length) => new Uint8Array(reader.readAsArrayBuffer(file.slice(offset, offset + length)))
  }
}

/**
 * Opens a video with the engine, which reads its container whatever the codecs; each stream says whether the engine
 * can decode it.
 * @param file The video file.
 * @returns The open video; rejects when the engine cannot read it.
 */
export const openVideoFile = async (file: File): Promise<OpenVideo> => {
  engine ??= createNataVideo()
  engine.catch(() => (engine = undefined))
  return (await engine).open(fileSource(file))
}
