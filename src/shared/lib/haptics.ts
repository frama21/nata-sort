// Short vibration patterns (ms). Subtle on purpose; the visual feedback is always shown as well.
const PATTERNS = { success: 12, error: [30, 40, 30] } as const

/**
 * A brief vibration confirming (or rejecting) an action. Only Chromium on Android implements
 * `navigator.vibrate`; everywhere else this does nothing. Skipped when "Reduce motion" is on in Settings.
 * @param kind "success" is a single short tick; "error" is a double pulse.
 */
export const haptic = (kind: keyof typeof PATTERNS) => {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return
  if (document.documentElement.dataset.reduceMotion === "true") return
  navigator.vibrate(PATTERNS[kind] as number | number[])
}
