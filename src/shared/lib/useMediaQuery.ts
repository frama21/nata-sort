import { useCallback, useSyncExternalStore } from "react"

const supported = () => typeof window !== "undefined" && typeof window.matchMedia === "function"

/**
 * Tracks a CSS media query; used where a panel must render in exactly one place.
 * @param query - A media query string, e.g. `(min-width: 1024px)`.
 * @returns Whether the query currently matches (`false` where media queries are unavailable).
 */
export const useMediaQuery = (query: string): boolean => {
  // Stable per query: a new function each render would make React drop and re-add the listener every time.
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!supported()) return () => {}
      const mql = window.matchMedia(query)
      mql.addEventListener("change", notify)
      return () => mql.removeEventListener("change", notify)
    },
    [query]
  )
  return useSyncExternalStore(
    subscribe,
    () => (supported() ? window.matchMedia(query).matches : false),
    () => false
  )
}
