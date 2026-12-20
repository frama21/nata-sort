import type { PhotoFile } from "../../project/index.ts"
import { UNKNOWN_ERROR } from "../constants/index.ts"
import type { SessionState } from "../types/index.ts"

/**
 * The message of a failure.
 * @param err - What was thrown.
 * @returns The `Error` message, or a fixed text for anything else.
 */
export const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : UNKNOWN_ERROR)

/**
 * The path of a photo in the shared catalog.
 * @param s - The state.
 * @param photo - The photo.
 * @returns `Folder/name` for a photo a cut moved, else its name at the root.
 */
export const pathOf = (s: SessionState, photo: PhotoFile): string => s.movedPaths[photo.key] ?? photo.name
