/** Files that belong next to photos (sidecar, system, notes and database files): leaving them out is not news. */
export const QUIET_EXTENSIONS: ReadonlySet<string> = new Set(
  ".xmp .aae .thm .pp3 .dop .ini .db .json .txt .log .bak".split(" ")
)

/** How many extensions the notice about left out files names. */
export const LEFT_OUT_NAMED = 3
