// The collections sub-module of the project engine: each sort folder is a collection of the shared catalog.
// The project door re-exports this.
export type { ApplyResult, CollectionPlan, CollectionSnapshot, FolderRef } from "./types/index.ts"
export { planCollectionSync, planSize } from "./helpers/index.ts"
export { applyCollectionPlan, syncFolderCollections } from "./stores/index.ts"
