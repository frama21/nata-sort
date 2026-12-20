/** History state a page leaves for the next one, so the next one can pick the hand-over up. */
export interface HandoverState {
  /** The start screen opened the project this entry shows: it lifts away over the workspace. */
  fromWelcome?: boolean
}

/** The state of a navigation that comes from the start screen. */
export const FROM_WELCOME: HandoverState = { fromWelcome: true }

/**
 * Whether a location's state says the start screen handed over to this page.
 * @param state - `location.state` (anything, or nothing).
 * @returns True when the start screen opened the project.
 */
export const cameFromWelcome = (state: unknown): boolean =>
  typeof state === "object" && state !== null && (state as HandoverState).fromWelcome === true
