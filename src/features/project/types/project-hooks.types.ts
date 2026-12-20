import type { ProjectNavigate } from "./project-page.types"

export interface UrlSyncArgs {
  openId: string | null
  urlId: string | undefined
  totalPhotos: number
  closing: boolean
  navigate: ProjectNavigate
  requestClose: () => void
}

export interface ProjectResumeArgs {
  urlId: string | undefined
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
