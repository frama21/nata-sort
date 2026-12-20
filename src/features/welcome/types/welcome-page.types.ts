import type { FileSystemHook } from "@/shared/types/file-system.types"

export interface WelcomePageProps {
  /** The open project (or none), handed over by the app (see `FeatureRoute.session`). */
  session: FileSystemHook
}
