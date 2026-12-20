// Door of the ports: how the engine talks to the platform, and how it tells the app things.
export { CoreError, memoryKeyValue } from "./helpers/index.ts"
export { configureCore, coreConfig, notify, resetCore } from "./stores/index.ts"
export type {
  CoreConfig,
  DecoderPort,
  FileHandlePort,
  FileWriter,
  FolderPort,
  KeyValuePort,
  Notice,
  NoticeIcon,
  NoticeKind,
  NoticeParams,
  PermissionMode,
  PermissionResult,
  RecordStorePort
} from "./types/index.ts"
