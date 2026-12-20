import { WelcomeView } from "../components"
import { useWelcomePage } from "../hooks"
import type { WelcomePageProps } from "../types"

/**
 * The start screen at `/`: open a folder (or drop one), or pick a recent project. The app gives it the
 * session (`FeatureRoute.session`); once a project opens, the page moves to the project's own URL.
 */
export const WelcomePage = ({ session: fs }: WelcomePageProps) => {
  useWelcomePage(fs)
  return (
    <div className="h-full">
      <WelcomeView
        isLoading={fs.isLoading}
        onLoadDirectory={fs.loadDirectory}
        onOpenRecent={fs.openRecentProject}
        onDropFolder={fs.openDroppedFolder}
      />
    </div>
  )
}
