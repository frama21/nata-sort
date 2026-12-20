import type { FileSystemHook } from "@/shared/types/file-system.types"

/** Props of `ClaudeBridge`. */
export interface ClaudeBridgeProps {
  /** The sorter session the bridge acts on. */
  fs: FileSystemHook
}
