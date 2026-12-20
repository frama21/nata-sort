import { EditorView } from "@/features/editor"

import { LeaveDialog, StartScreen } from "../components"
import { useProjectPage } from "../hooks"
import type { ProjectPageProps } from "../types"

/**
 * The sorting workspace at a project's own URL: preview and file each photo. While the project is not open yet
 * (a refresh, a bookmark) it shows the splash or the resume prompt, then the workspace. The app gives it the open
 * project (`session`, see `FeatureRoute.session`).
 */
export const ProjectPage = ({ session: fs }: ProjectPageProps) => {
  const { showStart, closing, blocker, ...start } = useProjectPage(fs)
  return (
    <>
      <div className="relative h-full">
        {showStart && <StartScreen fs={fs} {...start} />}
        {fs.photos.length > 0 && <EditorView fs={fs} closing={closing} />}
      </div>
      <LeaveDialog blocker={blocker} />
    </>
  )
}
