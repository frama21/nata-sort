import { useEffect } from "react"

import type { UrlSyncArgs } from "../types"

/**
 * The open project lives at /project/:id (its id in the recent list), so a refresh reopens it. A project open
 * without its id in the URL (a bare /project) moves to its own URL. Leaving the URL for the start screen (Back)
 * is the start screen page's business: it closes the project.
 */
export const useUrlSync = ({ openId, urlId, totalPhotos, closing, navigate }: UrlSyncArgs) => {
  useEffect(() => {
    if (!openId || totalPhotos === 0 || closing || urlId === openId) return
    navigate(`/project/${openId}`, urlId !== undefined)
  }, [openId, urlId, totalPhotos, closing, navigate])
}
