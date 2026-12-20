import type { RecentProject } from "@/core/recent"

export interface RecentProjectsProps {
  disabled: boolean
  onOpen: (id: string) => void
}

export interface RecentRowProps {
  project: RecentProject
  disabled: boolean
  onOpen: (id: string) => void
  onRename: (project: RecentProject) => void
  onRemove: (id: string) => void
}
