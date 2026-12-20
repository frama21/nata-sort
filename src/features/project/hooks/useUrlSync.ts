import { useEffect, useRef } from "react"

import type { UrlSyncArgs } from "../types"

/**
 * The open project lives at /project/:id (its id in the recent list), so a refresh reopens it.
 * Opening one from the start screen adds a history entry; Back then asks before leaving and closes it.
 */
export const useUrlSync = ({ openId, urlId, totalPhotos, closing, navigate, requestClose }: UrlSyncArgs) => {
  const shownId = useRef<string | null>(null)
  useEffect(() => {
    if (!openId) shownId.current = null // the session ended: reopening the same folder is a fresh open
    if (!openId || totalPhotos === 0 || closing) return
    if (urlId === openId) {
      shownId.current = openId
    } else if (!urlId && shownId.current === openId) {
      shownId.current = null
      requestClose()
    } else {
      navigate(`/project/${openId}`, urlId !== undefined)
    }
  }, [openId, urlId, totalPhotos, closing, navigate, requestClose])
}
