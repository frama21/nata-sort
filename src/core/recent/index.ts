// Door of the recent engine: the folders opened lately, for the start screen.
export type { RecentProject } from "./types/index.ts"
export {
  getRecentProject,
  listRecentProjects,
  removeRecentProject,
  renameRecentProject,
  saveRecentProject
} from "./services/index.ts"
