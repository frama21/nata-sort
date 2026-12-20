import type { ProjectNavigate } from "./project-page.types"

export interface UrlSyncArgs {
  openId: string | null
  urlId: string | undefined
  totalPhotos: number
  closing: boolean
  navigate: ProjectNavigate
}

export interface ProjectResumeArgs {
  urlId: string | undefined
  /** The id of the project the session has open (null: none). */
  openId: string | null
  totalPhotos: number
  error: string | null
  isLoading: boolean
  openRecentProject: (id: string) => Promise<void>
  navigate: ProjectNavigate
}

export interface ProjectMenuArgs {
  totalPhotos: number
  projectName: string | null
  openId: string | null
  closeProject: () => void
  renameProject: (name: string) => Promise<boolean>
  navigate: ProjectNavigate
  requestClose: () => void
}
