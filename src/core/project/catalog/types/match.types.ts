/** A file found on disk that an entry may have moved to. */
export interface MatchCandidate {
  path: string
  size: number
  fp: string
}

export interface MatchResult {
  /** Entries whose path still exists (a `missing` mark is cleared). */
  found: string[]
  /** Entries whose file moved to exactly one candidate: the new path. */
  moved: Record<string, string>
  /** Entries with no candidate: marked `missing`, metadata kept. */
  missing: string[]
  /** Entries with several candidates: kept, not guessed; the user is asked. */
  ambiguous: Record<string, string[]>
}
