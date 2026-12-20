import type { Blocker } from "react-router"

import type { FileSystemHook } from "@/shared/types/file-system.types"

import type { ProjectPageModel } from "./project-page.types"

export interface StartScreenProps extends Pick<
  ProjectPageModel,
  "welcomeLeaving" | "welcomeKey" | "booting" | "resume" | "resuming" | "onResume" | "onBack"
> {
  fs: FileSystemHook
}

export interface ErrorBannerProps {
  message: string
  onClose: () => void
}

export interface LeaveDialogProps {
  blocker: Blocker
}
