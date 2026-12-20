import { useEffect, useRef } from "react"

import { WARMED_KEPT, WARM_PARALLEL } from "../constants"

/**
 * Decodes the photos around the one in view, so stepping to them shows no spinner. They are decoded in order, a few
 * at a time; when the window moves, the ones that have not started are dropped.
 * @param warmUrls - Preview URLs worth decoding ahead of time, most urgent first.
 * @param warmOnce - Whether a URL warmed recently is not decoded again.
 */
export const useWarmUp = (warmUrls: string[], warmOnce: boolean) => {
  const warmKey = warmUrls.join("\n") // a stable dependency: EditorView builds a new array on every render
  // Shared by every run of the effect: a decode that started for an older window still counts against the limit.
  const warm = useRef({ inFlight: 0, pump: () => {}, done: new Set<string>() })
  useEffect(() => {
    const state = warm.current
    // What was warmed recently is not decoded again (every step shifts the window by one photo, so only its far
    // edge is new); an old entry that fell out of the memory is simply decoded again when it comes back.
    const urls = (warmKey ? warmKey.split("\n") : []).filter(url => !(warmOnce && state.done.has(url))) // blob URLs hold no newline
    let cancelled = false
    let next = 0
    const pump = () => {
      while (!cancelled && state.inFlight < WARM_PARALLEL && next < urls.length) {
        const url = urls[next++]
        const img = new Image()
        img.src = url
        state.inFlight++
        state.done.add(url)
        if (state.done.size > WARMED_KEPT) state.done.delete(state.done.values().next().value as string)
        img
          .decode()
          .catch(() => state.done.delete(url)) // a failed warm-up is not an error: the viewer retries on display
          .finally(() => {
            state.inFlight--
            state.pump() // the newest window's pump, which may not be this run's
          })
      }
    }
    state.pump = pump
    pump()
    return () => {
      cancelled = true
    }
  }, [warmKey, warmOnce])
}
