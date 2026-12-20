import { LOUPE_SIZE, LOUPE_ZOOM } from "../../../constants"
import type { LoupeLensProps } from "../types"

/** The desktop hover loupe (magnifier): a round lens that follows the cursor and shows the photo at 2.5x. */
export const LoupeLens = ({ loupe, url }: LoupeLensProps) => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed z-(--z-popover) hidden overflow-hidden rounded-full border-2 border-surface-raised shadow-e2 md:block"
    style={{
      width: LOUPE_SIZE,
      height: LOUPE_SIZE,
      left: loupe.cx - LOUPE_SIZE / 2,
      top: loupe.cy - LOUPE_SIZE / 2,
      backgroundColor: "var(--surface-2)",
      backgroundImage: `url("${url}")`,
      backgroundRepeat: "no-repeat",
      backgroundSize: `${loupe.w * LOUPE_ZOOM}px ${loupe.h * LOUPE_ZOOM}px`,
      backgroundPosition: `${-(loupe.x * LOUPE_ZOOM - LOUPE_SIZE / 2)}px ${-(loupe.y * LOUPE_ZOOM - LOUPE_SIZE / 2)}px`
    }}
  />
)
