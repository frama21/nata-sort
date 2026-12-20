import type { DecoderPort } from "./decoder.types.ts"
import type { KeyValuePort } from "./key-value.types.ts"
import type { Notice } from "./notice.types.ts"
import type { RecordStorePort } from "./store.types.ts"

/** What only the app knows, handed to the engine once at start (see `configureCore`). */
export interface CoreConfig {
  /** Receives every notice the engine raises. */
  notify: (notice: Notice) => void
  /** The language of the UI, for month names and the like. */
  locale: () => string
  /** Where small settings such as a project's filter are kept. */
  keyValue: KeyValuePort
  /** Where recently opened projects are kept; null where there is no such storage. */
  recents: RecordStorePort | null
  /** The RAW decoder of the platform; null where there is none (no RAW support then). */
  decoder: DecoderPort | null
  /** The version of the app, written into the shared catalog as the writer's version. */
  appVersion: string
}
