// The filter is kept per project on this device (the key-value port), never in the catalog.
import { coreConfig } from "../../ports/index.ts"
import type { CatalogFilter } from "../types/index.ts"
import { NO_FILTER } from "../constants/index.ts"
import { filterStorageKey, isFiltering, parseFilter } from "../helpers/index.ts"

/**
 * The filter saved for a project (invalid or missing data gives no filter).
 * @param projectId The project's id.
 * @returns The filter.
 */
export const loadFilter = (projectId: string): CatalogFilter => {
  try {
    return parseFilter(JSON.parse(coreConfig().keyValue.getItem(filterStorageKey(projectId)) ?? "null"))
  } catch {
    return NO_FILTER
  }
}

/**
 * Saves the filter of a project (removes it when no chip is on).
 * @param projectId The project's id.
 * @param f The filter.
 */
export const saveFilter = (projectId: string, f: CatalogFilter) => {
  try {
    if (isFiltering(f)) coreConfig().keyValue.setItem(filterStorageKey(projectId), JSON.stringify(f))
    else coreConfig().keyValue.removeItem(filterStorageKey(projectId))
  } catch {
    // Storage is blocked: the filter just lasts for this session.
  }
}
