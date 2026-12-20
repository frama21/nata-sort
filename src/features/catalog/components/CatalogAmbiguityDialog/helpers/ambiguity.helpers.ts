import { MAX_PATH } from "../constants"

/**
 * Shortens a long path in the middle, keeping the start and the file name.
 * @param path The path to show.
 * @returns The path, or its shortened form past `MAX_PATH` characters.
 */
export const middle = (path: string) =>
  path.length <= MAX_PATH ? path : `${path.slice(0, 12)}…${path.slice(path.length - (MAX_PATH - 13))}`
