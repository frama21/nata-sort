import { useCallback, useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useBlocker, useLocation, useNavigate, useParams } from "react-router"
import { XIcon } from "lucide-react"

import { BootSplash } from "@/shared/components/brand/BootSplash"
import { Banner } from "@/shared/components/ui/banner"
import { Button } from "@/shared/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { useProjectStore } from "@/shared/stores/project.store"

import { ClaudeBridge } from "../components/ClaudeBridge"
import { EditorView } from "../components/EditorView"
import { ResumeProject } from "../components/ResumeProject"
import { WelcomeView } from "../components/WelcomeView"
import type { FileSystemHook } from "@/shared/types/file-system.types"
import { pendingSaves } from "@/core/project"
import { getRecentProject } from "@/core/recent"

/** How long the start screen stays to fade away once a project opens (matches the 200 ms `welcome-out`). */
const WELCOME_EXIT_MS = 200

/** How long the workspace fades out before the project is actually closed (matches the 200 ms `fade-out`). */
const WORKSPACE_EXIT_MS = 200

/**
 * The sorting workspace: pick a folder, then preview and file each photo.
 * The app gives it the open project (`session`, see `FeatureRoute.session`).
 */
export const SorterPage = ({ session: fs }: { session: FileSystemHook }) => {
  const { t } = useTranslation()
  const totalPhotos = fs.photos.length

  // When a project opens, the start screen stays mounted for a moment and lifts away over the
  // workspace as it slides in, instead of one view snapping to the other.
  const [wasEmpty, setWasEmpty] = useState(totalPhotos === 0)
  const [welcomeLeaving, setWelcomeLeaving] = useState(false)
  // Bumped each time the start screen returns, so it remounts with a fresh recent-projects list even
  // if the project was closed while the previous copy was still leaving.
  const [welcomeKey, setWelcomeKey] = useState(0)
  if ((totalPhotos === 0) !== wasEmpty) {
    setWasEmpty(totalPhotos === 0)
    setWelcomeLeaving(totalPhotos > 0)
    if (totalPhotos === 0) setWelcomeKey(k => k + 1)
  }
  useEffect(() => {
    if (!welcomeLeaving) return
    const timer = setTimeout(() => setWelcomeLeaving(false), WELCOME_EXIT_MS)
    return () => clearTimeout(timer)
  }, [welcomeLeaving])

  // The start screen can be scrolled (a short screen); the workspace must start at the top.
  const hasProject = totalPhotos > 0
  useEffect(() => {
    if (hasProject) document.getElementById("main")?.scrollTo(0, 0)
  }, [hasProject])

  // Closing a project first plays the workspace's exit (the mirror of opening one), then closes it and
  // leaves the project's URL. The panels are inert meanwhile, so a second click or a stray key does nothing.
  const routerNavigate = useNavigate()
  // The page's own URL moves (to the open project's URL, and after closing it) are not "leaving": the leave
  // guard lets a move to exactly this path through. A ref, not history state, because Back to that entry
  // later must still ask; and the guard is re-registered each render, so it may miss the move entirely
  // (then the path simply stays allowed until the next own move replaces it).
  const ownMoveTo = useRef<string | null>(null)
  const navigate = useCallback(
    (to: string, replace: boolean) => {
      ownMoveTo.current = to
      void routerNavigate(to, { replace })
    },
    [routerNavigate]
  )
  const { projectName, projectId: openId, closeProject, openRecentProject } = fs
  const { projectId: urlId } = useParams()
  const [closing, setClosing] = useState(false)
  const requestClose = useCallback(() => setClosing(true), [])
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(() => {
      setClosing(false)
      closeProject()
      navigate("/", true)
    }, WORKSPACE_EXIT_MS)
    return () => clearTimeout(timer)
  }, [closing, closeProject, navigate])

  // The open project lives at /project/:id (its id in the recent list), so a refresh reopens it.
  // Opening one from the start screen adds a history entry; Back then asks before leaving and closes it.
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

  // "/project" without an id is not a page of its own: the start screen.
  const { pathname } = useLocation()
  const bareProjectPath = !urlId && pathname !== "/"
  useEffect(() => {
    if (bareProjectPath) navigate("/", true)
  }, [bareProjectPath, navigate])

  // Landing on a project URL with nothing open (a refresh, a bookmark): reopen it. A folder whose
  // permission is still granted opens at once; otherwise the browser asks only from a click, so the
  // resume screen offers one. An unknown id goes back to the start screen.
  const [resume, setResume] = useState<{ id: string; name: string } | null>(null)
  const [resuming, setResuming] = useState(false)
  useEffect(() => {
    if (!urlId || useProjectStore.getState().name !== null) return
    let live = true
    void (async () => {
      const recent = await getRecentProject(urlId)
      if (!live) return
      if (!recent) {
        navigate("/", true)
        return
      }
      const permission = await recent.handle
        .queryPermission?.({ mode: "readwrite" })
        .catch(() => "prompt" as const)
      if (!live) return
      if (permission === "granted") void openRecentProject(urlId)
      else setResume({ id: urlId, name: recent.name })
    })()
    return () => {
      live = false
    }
    // Only when the URL's project changes: opening and closing the session move the URL themselves.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [urlId])
  if (resume && (totalPhotos > 0 || urlId !== resume.id)) setResume(null)
  // The URL's project failed to open (folder gone, nothing to sort): back to the start screen, which shows why.
  const restoreFailed = Boolean(urlId && fs.error && totalPhotos === 0 && !fs.isLoading && !resume)
  useEffect(() => {
    if (restoreFailed) navigate("/", true)
  }, [restoreFailed, navigate])

  // Tell the top bar a project is open so its project menu can offer Rename, Switch and Close. Switching closes
  // this project and moves to the other one's URL; the "landing on a project URL" step above then reopens it (or
  // offers the resume click when the browser needs one). The actions read the latest values through a ref, so the
  // top bar's entry is only replaced when the project itself changes.
  const menuActions = useRef({ closeProject, navigate, renameProject: fs.renameProject })
  useEffect(() => {
    menuActions.current = { closeProject, navigate, renameProject: fs.renameProject }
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

  // Closing or reloading the tab mid-write would leave the project file (or a half-copied photo)
  // inconsistent. Warn only while a write is actually in flight; saved progress needs no prompt.
  const sortingCount = fs.sortingKeys.size
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (sortingCount > 0 || pendingSaves() > 0) e.preventDefault()
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [sortingCount])

  // Directory handles live only in memory, so leaving this page ends the session.
  // Progress is already saved to the folder; still, confirm (in-app) before navigating away.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (nextLocation.pathname === ownMoveTo.current) {
      ownMoveTo.current = null
      return false
    }
    return totalPhotos > 0 && currentLocation.pathname !== nextLocation.pathname
  })

  return (
    <>
      <ClaudeBridge fs={fs} />
      {fs.error && (
        <div className="m-3 max-w-md">
          <Banner
            tone="danger"
            title={fs.error}
            action={
              <Button variant="text" icon size="small" label={t("common.close")} onClick={fs.clearError}>
                <XIcon />
              </Button>
            }
          />
        </div>
      )}

      <div className="relative h-full">
        {(totalPhotos === 0 || welcomeLeaving) && (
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
            {resume ? (
              <ResumeProject
                name={resume.name}
                busy={resuming}
                onResume={() => {
                  setResuming(true)
                  // The click lets openRecentProject ask the browser for access again.
                  void openRecentProject(resume.id).finally(() => setResuming(false))
                }}
                onBack={() => navigate("/", true)}
              />
            ) : urlId && !welcomeLeaving ? (
              // Reopening the URL's project: the splash, not a flash of the start screen.
              <BootSplash />
            ) : (
              <WelcomeView
                key={welcomeKey}
                isLoading={fs.isLoading}
                onLoadDirectory={fs.loadDirectory}
                onOpenRecent={fs.openRecentProject}
                onDropFolder={fs.openDroppedFolder}
              />
            )}
          </div>
        )}
        {totalPhotos > 0 && <EditorView fs={fs} closing={closing} />}
      </div>

      <Dialog
        open={blocker.state === "blocked"}
        onOpenChange={open => !open && blocker.state === "blocked" && blocker.reset()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("sorter.leaveTitle")}</DialogTitle>
            <DialogDescription>{t("sorter.leaveConfirm")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button onClick={() => blocker.state === "blocked" && blocker.reset()}>{t("sorter.leaveStay")}</Button>
            <Button variant="flat" color="danger" onClick={() => blocker.state === "blocked" && blocker.proceed()}>
              {t("sorter.leaveGo")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
