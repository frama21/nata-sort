import type { FileSystemHook } from "@/shared/types/file-system.types"

/** Props of `AgentBridge`. */
export interface AgentBridgeProps {
  /** The sorter session the bridge acts on. */
  fs: FileSystemHook
}
