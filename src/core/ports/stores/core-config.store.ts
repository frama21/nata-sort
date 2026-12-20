import { createDefaultCoreConfig } from "../helpers/index.ts"
import type { CoreConfig, Notice } from "../types/index.ts"

let config: CoreConfig = createDefaultCoreConfig()

/**
 * Hands the engine what only the app knows. Call it once at start; what is left out keeps its default (no
 * notices, English, memory storage).
 * @param next - The parts to set.
 */
export const configureCore = (next: Partial<CoreConfig>): void => {
  config = { ...config, ...next }
}

/**
 * Puts everything back to the defaults (tests).
 */
export const resetCore = (): void => {
  config = createDefaultCoreConfig()
}

/**
 * The engine's current configuration (for engine code only).
 * @returns The configuration.
 */
export const coreConfig = (): CoreConfig => config

/**
 * Raises a notice to the app.
 * @param notice - What to tell the user.
 * @returns Nothing; the app's `notify` decides what to show.
 */
export const notify = (notice: Notice): void => config.notify(notice)
