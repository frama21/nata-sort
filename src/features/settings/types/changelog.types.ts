export interface ReleaseSection {
  title: string
  items: string[]
}

export interface Release {
  version: string
  /** `YYYY-MM-DD`, or whatever the changelog wrote after the dash (e.g. `2025-05`). */
  date?: string
  /** Block quote under the heading (rebrand and breaking-change notices). */
  note?: string
  sections: ReleaseSection[]
}

/** One line of the flattened timeline; this is what the virtual list renders. */
export type ChangelogRow =
  | { kind: "release"; release: Release }
  | { kind: "note"; text: string }
  | { kind: "section"; title: string }
  | { kind: "item"; text: string; last: boolean }

/** Props of one row of the timeline. */
export interface TimelineRowProps {
  row: ChangelogRow
}

/** Props of a text with `code`, **bold** and [link](url) markup. */
export interface InlineTextProps {
  text: string
}

/** What the changelog parser knows while it reads line after line. */
export interface ParseState {
  release?: Release
  section?: ReleaseSection
  inItem: boolean
}
