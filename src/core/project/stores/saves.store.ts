// How many writes the user can see are in flight ("Saving…"). The write queue counts; the app shows it.
let pending = 0
const listeners = new Set<(pending: number) => void>()

const emit = () => {
  for (const listener of listeners) listener(pending)
}

/** A visible write starts. */
export const beginSave = (): void => {
  pending++
  emit()
}

/** A visible write ends (never below zero). */
export const endSave = (): void => {
  pending = Math.max(0, pending - 1)
  emit()
}

/**
 * Writes in flight now.
 * @returns The count.
 */
export const pendingSaves = (): number => pending

/**
 * Calls `listener` with the new count whenever it changes.
 * @param listener - What to call.
 * @returns A function that stops listening.
 */
export const onSavesChange = (listener: (pending: number) => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Forgets all counts and listeners (tests).
 */
export const resetSaves = (): void => {
  pending = 0
  listeners.clear()
}
