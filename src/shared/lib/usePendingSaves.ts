import { useSyncExternalStore } from "react"

import { onSavesChange, pendingSaves } from "@/core/project"

/**
 * How many project-file writes are queued or running that the user should see (the engine's count).
 * @returns The number of pending saves.
 */
export const usePendingSaves = (): number => useSyncExternalStore(onSavesChange, pendingSaves)
