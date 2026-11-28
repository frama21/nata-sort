import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import { NataMark } from "./NataMark"

/**
 * The app's loading screen (design-system/components/Launcher, "Splash sebelum app siap"): the NATA mark,
 * 48 px, in the middle of the page background, with a thin indeterminate line 20 px under it (the same
 * sweep as RONA) and no text or spinner. `index.html` holds a
 * static copy that shows before any script runs; this one takes over when React renders, so the splash
 * stays on screen without a break. When the app is ready it fades out in 200 ms (a ghost copy, so the page
 * underneath is already in place); with "Reduce motion" it goes at once. It has no minimum duration. The
 * `.boot*` rules live in `index.html`.
 * @returns The splash.
 */
export const BootSplash = () => {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = ref.current
    return () => {
      if (!node || document.documentElement.dataset.reduceMotion === "true") return
      const ghost = node.cloneNode(true) as HTMLElement
      ghost.classList.add("boot-ghost")
      ghost.removeAttribute("role") // the live status above is already gone; the ghost is only a picture
      ghost.setAttribute("aria-hidden", "true")
      document.body.appendChild(ghost)
      ghost.addEventListener("animationend", () => ghost.remove())
      setTimeout(() => ghost.remove(), 400) // in case the animation never runs (hidden tab)
    }
  }, [])

  return (
    <div ref={ref} className="boot" role="status">
      <NataMark className="boot-mark" />
      <span className="boot-meter" aria-hidden>
        <span className="boot-seg" />
      </span>
      <span className="boot-sr">{t("route.loading")}</span>
    </div>
  )
}
