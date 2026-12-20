import type { ChangelogRow } from "../types"

/** A release heading: `## [version] - date`. */
export const RELEASE_HEADING = /^## \[([^\]]+)\](?: +- +(\S.*))?$/

// First guess per row kind; the real height is measured once the row is on screen.
export const ROW_ESTIMATE: Record<ChangelogRow["kind"], number> = { release: 44, note: 48, section: 32, item: 52 }

export const SECTION_TONE: Record<string, string> = {
  added: "text-success",
  changed: "text-accent-strong",
  fixed: "text-warning",
  security: "text-destructive"
}

/** Splits a text at `code`, **bold** and [links](url). */
export const INLINE_MARKUP = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\][]+\]\([^()\s]+\))/
