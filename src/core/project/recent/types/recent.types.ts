import type { FolderPort } from "../../../ports/index.ts"

export interface RecentProject {
  id: string
  /** The folder's name, or the name the user gave it in the recent list (`renamed`). */
  name: string
  /** True once the user renamed the project: its name is then kept when the folder is opened again. */
  renamed?: boolean
  photoCount: number
  /** Epoch ms of the last time the project was opened or closed. */
  updatedAt: number
  handle: FolderPort
}
