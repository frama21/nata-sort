import type { SessionActions } from "./session-actions.types.ts"
import type { SessionEvent } from "./session-events.types.ts"
import type { SessionState } from "./session-state.types.ts"

/** The session of one open project: state, what can be done to it, and what it reports. */
export interface Session {
  /** The current state (always up to date, also before the listeners were called). */
  getState: () => SessionState
  /** Calls `listener` once per tick after state changes, however many changes there were. */
  subscribe: (listener: () => void) => () => void
  actions: SessionActions
  /** Calls `listener` for each event, at once. */
  subscribeEvents: (listener: (event: SessionEvent) => void) => () => void
  /** Delivers the pending notification now instead of at the end of the tick (for a caller that must see it at once). */
  flush: () => void
  /** What a view's unmount did: revokes the URLs, writes the pending metadata, stops the timers and the background work. */
  dispose: () => void
}
