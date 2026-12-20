// Door of the db engine, the project database: the neutral reader of the three apps' databases and NATA's own
// read-modify-write of its file.
export { DB_VERSION, PROJECT_DB_FILES } from "./constants/index.ts"
export { readProjectDb } from "./helpers/index.ts"
export {
  acceptDbOnDisk,
  dbChangedOutside,
  holdDbAutosave,
  initProjectDatabase,
  updateDatabaseAfterOperation,
  updateDatabaseCollections,
  updateDatabaseFolders,
  updateDatabaseMetadata,
  updateDatabaseMode
} from "./stores/index.ts"
export type { CompleteProjectState, DbApp, ProjectDbView } from "./types/index.ts"
