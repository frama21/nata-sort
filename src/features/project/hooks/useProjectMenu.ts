import { useEffect, useRef } from "react"

import { useProjectStore } from "@/shared/stores/project.store"

import type { ProjectMenuArgs } from "../types"

/**
 * Tells the top bar a project is open so its project menu can offer Rename, Switch and Close. Switching closes
 * this project and moves to the other one's URL; the resume step then reopens it (or offers the resume click
 * when the browser needs one). The actions read the latest values through a ref, so the top bar's entry is only
 * replaced when the project itself changes.
 */
export const useProjectMenu = ({
  totalPhotos,
  projectName,
  openId,
  closeProject,
  renameProject,
  navigate,
  requestClose
}: ProjectMenuArgs) => {
  const menuActions = useRef({ closeProject, navigate, renameProject })
  useEffect(() => {
    menuActions.current = { closeProject, navigate, renameProject }
  })
  useEffect(() => {
    if (totalPhotos === 0 || !projectName) return
    useProjectStore.getState().open(projectName, requestClose, {
      id: openId,
      rename: name => void menuActions.current.renameProject(name),
      switchTo: id => {
        menuActions.current.closeProject()
        menuActions.current.navigate(`/project/${id}`, false)
      }
    })
    return () => useProjectStore.getState().clear()
  }, [totalPhotos, projectName, requestClose, openId])
}
