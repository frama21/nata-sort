import { useState, type DragEvent } from "react"
import { useTranslation } from "react-i18next"
import { FolderOpen, Loader2 } from "lucide-react"

import { NataMark, NataWordmark } from "@/shared/components/brand/NataMark"
import { cn } from "@/shared/lib/utils"

import { version } from "../../../../package.json"
import { RecentProjects } from "./RecentProjects"

interface WelcomeViewProps {
  isLoading: boolean
  onLoadDirectory: () => void
  onOpenRecent: (id: string) => void
  /** A folder was dropped on the target: the promise from `item.getAsFileSystemHandle()`. */
  onDropFolder: (handle: Promise<FileSystemHandle | null>) => void
}

/**
 * The start screen ("Launcher", design-system/components/Launcher): the logo, a title, one sentence about
 * the app, the recent projects, and one main action: "Open folder", a framed target that also takes a
 * dragged folder. The teal piece of the logo sits on its corner. Everything rises in once (360 ms, 60 ms
 * apart, the `enter` class and its `--i` index); the piece drops in last.
 * @returns The start screen.
 */
export const WelcomeView = ({ isLoading, onLoadDirectory, onOpenRecent, onDropFolder }: WelcomeViewProps) => {
  const { t } = useTranslation()
  const [over, setOver] = useState(false)
  const index = (i: number) => ({ "--i": i }) as React.CSSProperties

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    if (isLoading) return
    // The item is only valid inside this event, so the handle is requested right here.
    const item = [...e.dataTransfer.items].find(i => i.kind === "file")
    const handle = item?.getAsFileSystemHandle?.() ?? Promise.resolve(null)
    onDropFolder(handle)
  }

  return (
    <div
      data-launcher
      className="mx-auto flex min-h-full w-full max-w-[880px] flex-col justify-center gap-8 p-6 max-md:pb-20"
    >
      <div className="grid gap-8 sm:grid-cols-2 sm:items-start">
        {/* Decorative: the top bar carries the page's "NATA" heading. */}
        <div className="flex min-w-0 flex-col gap-4">
          <div aria-hidden className="enter flex items-center gap-3" style={index(0)}>
            <NataMark className="size-10 text-brand-ink dark:text-brand-paper" />
            <NataWordmark className="h-5 w-auto text-brand-ink dark:text-brand-paper" />
          </div>
          <h2 className="enter text-[28px] leading-8 font-semibold tracking-[-0.01em]" style={index(1)}>
            {t("welcome.title")}
          </h2>
          <p className="enter max-w-[40ch] text-sm text-muted-foreground" style={index(2)}>
            {t("welcome.description")}
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading}
          aria-busy={isLoading || undefined}
          aria-labelledby="welcome-drop-title"
          aria-describedby="welcome-drop-hint"
          onClick={onLoadDirectory}
          onDragEnter={e => {
            e.preventDefault()
            setOver(true)
          }}
          onDragOver={e => e.preventDefault()}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
          data-over={over}
          style={index(3)}
          className={cn(
            "enter launcher-drop relative flex min-h-[200px] cursor-pointer flex-col items-start justify-end gap-2 rounded-[28px] border border-dashed border-border-strong bg-surface p-6 text-left text-foreground transition-colors duration-(--dur-fast) ease-(--ease-out) outline-none hover:bg-surface-raised active:bg-surface-raised disabled:cursor-progress sm:row-span-2 sm:col-start-2 sm:row-start-1",
            "data-[over=true]:border-solid data-[over=true]:border-accent-strong data-[over=true]:bg-accent-soft"
          )}
        >
          {isLoading ? (
            <Loader2 aria-hidden className="size-8 animate-spin" />
          ) : (
            <FolderOpen aria-hidden className="size-8" />
          )}
          <span id="welcome-drop-title" className="text-base font-semibold">
            {isLoading ? t("welcome.ctaLoading") : t("welcome.cta")}
          </span>
          <span
            id="welcome-drop-hint"
            className="hidden text-[13px] text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:inline"
          >
            {t("welcome.dropHint")}
          </span>
        </button>

        <div className="enter min-w-0 sm:col-start-1 sm:row-start-2" style={index(4)}>
          <RecentProjects disabled={isLoading} onOpen={onOpenRecent} />
        </div>
      </div>

      <div className="enter flex flex-col items-center gap-1 text-center" style={index(5)}>
        <p className="text-xs text-muted-foreground">{t("welcome.requirement")}</p>
        <p className="text-xs text-muted-foreground tabular-nums">{t("welcome.version", { version })}</p>
      </div>
    </div>
  )
}
