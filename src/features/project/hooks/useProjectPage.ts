import { useLocation, useParams } from "react-router"

import { cameFromWelcome } from "@/shared/lib/route-state"

import type { FileSystemHook } from "@/shared/types/file-system.types"

import type { ProjectPageModel } from "../types"
import { useBareProjectRedirect } from "./useBareProjectRedirect"
import { useLeaveBlocker } from "./useLeaveBlocker"
import { useOwnNavigation } from "./useOwnNavigation"
import { useProjectMenu } from "./useProjectMenu"
import { useProjectResume } from "./useProjectResume"
import { useUnloadWarning } from "./useUnloadWarning"
import { useUrlSync } from "./useUrlSync"
import { useWelcomeTransition } from "./useWelcomeTransition"
import { useWorkspaceClose } from "./useWorkspaceClose"

/**
 * The view model of `ProjectPage`: the welcome -> workspace transition, the URL <-> session sync, the resume
 * flow, the project menu and the leave guards. The order of the steps is the order their effects run in.
 * @param fs - The open project (or none).
 * @returns What `ProjectPage` renders from.
 */
export const useProjectPage = (fs: FileSystemHook): ProjectPageModel => {
  const totalPhotos = fs.photos.length
  const { projectName, projectId: openId, closeProject, openRecentProject, renameProject } = fs
  const { projectId: urlId } = useParams()
  const fromWelcome = cameFromWelcome(useLocation().state)

  const { welcomeLeaving, welcomeKey } = useWelcomeTransition(totalPhotos, fromWelcome)
  const { navigate, ownMoveRef } = useOwnNavigation()
  const { closing, requestClose } = useWorkspaceClose(closeProject, navigate)
  useUrlSync({ openId, urlId, totalPhotos, closing, navigate })
  useBareProjectRedirect(urlId, navigate)
  const { resume, resuming, onResume, onBack } = useProjectResume({
    urlId,
    openId,
    totalPhotos,
    error: fs.error,
    isLoading: fs.isLoading,
    openRecentProject,
    navigate
  })
  useProjectMenu({ totalPhotos, projectName, openId, closeProject, renameProject, navigate, requestClose })
  useUnloadWarning(fs.sortingKeys.size)
  const blocker = useLeaveBlocker(totalPhotos, ownMoveRef)

  return {
    showStart: totalPhotos === 0 || welcomeLeaving,
    welcomeLeaving,
    welcomeKey,
    booting: Boolean(urlId) && !welcomeLeaving,
    resume,
    resuming,
    onResume,
    onBack,
    closing,
    blocker
  }
}
