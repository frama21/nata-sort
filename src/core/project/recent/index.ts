// The recent-projects sub-module of the project engine: the folders opened lately, for the start screen.
// The project door re-exports this.
export type { RecentProject } from "./types/index.ts"
export {
  getRecentProject,
  listRecentProjects,
  removeRecentProject,
  renameRecentProject,
  saveRecentProject
} from "./services/index.ts"
