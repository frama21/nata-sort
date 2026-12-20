import type { CoreConfig } from "../types/index.ts"
import { memoryKeyValue } from "./key-value.helpers.ts"

/**
 * The engine's default configuration: no notices, English, memory storage, no RAW decoder.
 * @returns A fresh configuration.
 */
export const createDefaultCoreConfig = (): CoreConfig => ({
  notify: () => {},
  locale: () => "en",
  keyValue: memoryKeyValue(),
  recents: null,
  decoder: null,
  appVersion: "0.0.0"
})
