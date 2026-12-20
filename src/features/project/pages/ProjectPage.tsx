import { ClaudeBridge } from "@/features/mcp-bridge"
import { EditorView } from "@/features/editor"

import { ErrorBanner, LeaveDialog, StartScreen } from "../components"
import { useProjectPage } from "../hooks"
import type { ProjectPageProps } from "../types"

/**
 * The sorting workspace: pick a folder, then preview and file each photo.
 * The app gives it the open project (`session`, see `FeatureRoute.session`).
 */
export const ProjectPage = ({ session: fs }: ProjectPageProps) => {
  const { showStart, closing, blocker, ...start } = useProjectPage(fs)
  return (
    <>
      <ClaudeBridge fs={fs} />
      {fs.error && <ErrorBanner message={fs.error} onClose={fs.clearError} />}
      <div className="relative h-full">
        {showStart && <StartScreen fs={fs} {...start} />}
        {fs.photos.length > 0 && <EditorView fs={fs} closing={closing} />}
      </div>
      <LeaveDialog blocker={blocker} />
    </>
  )
}
