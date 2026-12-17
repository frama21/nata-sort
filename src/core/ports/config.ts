import { memoryKeyValue, type KeyValuePort } from "./small.port"
import type { Notice } from "./notice"

/** What only the app knows, handed to the engine once at start (see `configureCore`). */
export interface CoreConfig {
  /** Receives every notice the engine raises. */
  notify: (notice: Notice) => void
  /** The language of the UI, for month names and the like. */
  locale: () => string
  /** Where small settings such as a project's filter are kept. */
  keyValue: KeyValuePort
}

const defaults = (): CoreConfig => ({ notify: () => {}, locale: () => "en", keyValue: memoryKeyValue() })

let config: CoreConfig = defaults()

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
  config = defaults()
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
