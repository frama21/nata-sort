// Door of the ports: how the engine talks to the platform, and how it tells the app things.
export type { FileHandlePort, FileWriter, FolderPort, PermissionMode } from "./folder.types"
export { memoryKeyValue, type KeyValuePort } from "./small.port"
export { CoreError, type Notice, type NoticeIcon, type NoticeKind, type NoticeParams } from "./notice"
export type { DecoderPort } from "./decoder.types"
export type { RecordStorePort } from "./store.types"
export { configureCore, coreConfig, notify, resetCore, type CoreConfig } from "./config"
