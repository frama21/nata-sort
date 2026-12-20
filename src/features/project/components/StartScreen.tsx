import type { ReactNode } from "react"

import { ResumeProject, WelcomeView } from "@/features/welcome"
import { BootSplash } from "@/shared/components/brand/BootSplash"

import type { StartScreenProps } from "../types"

/** The start screen: the resume prompt, the splash while a URL's project reopens, or the welcome view. */
export const StartScreen = ({
  fs,
  welcomeLeaving,
  welcomeKey,
  booting,
  resume,
  resuming,
  onResume,
  onBack
}: StartScreenProps) => {
  let content: ReactNode
  if (resume) {
    content = <ResumeProject name={resume.name} busy={resuming} onResume={onResume} onBack={onBack} />
  } else if (booting) {
    // Reopening the URL's project: the splash, not a flash of the start screen.
    content = <BootSplash />
  } else {
    content = (
      <WelcomeView
        key={welcomeKey}
        isLoading={fs.isLoading}
        onLoadDirectory={fs.loadDirectory}
        onOpenRecent={fs.openRecentProject}
        onDropFolder={fs.openDroppedFolder}
      />
    )
  }
  return (
    <div
      // Same element and position in the tree before and during the exit, so the screen is not remounted.
      inert={welcomeLeaving}
      aria-hidden={welcomeLeaving || undefined}
      className={
        welcomeLeaving
          ? "pointer-events-none absolute inset-0 z-(--z-sticky) animate-welcome-out bg-background"
          : "h-full"
      }
    >
      {content}
    </div>
  )
}
