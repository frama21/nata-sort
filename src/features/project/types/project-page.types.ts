import type { Blocker } from "react-router"

import type { FileSystemHook } from "@/shared/types/file-system.types"

export interface ProjectPageProps {
  /** The open project (or none), handed over by the app (see `FeatureRoute.session`). */
  session: FileSystemHook
}

/** Moves to one of the page's own URLs; `replace` swaps the history entry instead of adding one. */
export type ProjectNavigate = (to: string, replace: boolean) => void

/** A recent project whose folder needs a click before the browser grants access again. */
export interface ResumeTarget {
  id: string
  name: string
}

/** What the page renders from, as built by `useProjectPage`. */
export interface ProjectPageModel {
  /** Whether the start screen is in the tree (nothing open, or still lifting away). */
  showStart: boolean
  welcomeLeaving: boolean
  welcomeKey: number
  /** Reopening the URL's project: the splash is shown instead of the start screen. */
  booting: boolean
  resume: ResumeTarget | null
  resuming: boolean
  onResume: () => void
  onBack: () => void
  /** The workspace plays its exit. */
  closing: boolean
  blocker: Blocker
}
