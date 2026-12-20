import { MAX_NAME_LENGTH } from "../constants/index.ts"
import type { RecentProject } from "../types/index.ts"

/**
 * Whether a stored value is a valid recent project. Stored data is only as trusted as the browser profile, but it is
 * re-validated on read anyway.
 * @param value Anything read from the store.
 * @returns True for a valid `RecentProject`.
 */
export const isRecentProject = (value: unknown): value is RecentProject => {
  if (typeof value !== "object" || value === null) return false
  const v = value as Partial<RecentProject>
  return (
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    v.name.length > 0 &&
    v.name.length <= MAX_NAME_LENGTH &&
    (v.renamed === undefined || typeof v.renamed === "boolean") &&
    typeof v.photoCount === "number" &&
    Number.isInteger(v.photoCount) &&
    v.photoCount >= 0 &&
    typeof v.updatedAt === "number" &&
    Number.isFinite(v.updatedAt) &&
    typeof v.handle === "object" &&
    v.handle !== null &&
    v.handle.kind === "directory"
  )
}
