import { useState, type DragEvent } from "react"
import { useTranslation } from "react-i18next"
import { FolderOpen } from "lucide-react"

import { NataMark, NataWordmark } from "@/shared/components/brand/NataMark"
import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"
import { useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"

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
 * The start screen ("Launcher", design-system/components/Launcher): two equal columns once its container
 * is wider than 800 px, one column below. Left: the logo, a title, one sentence about the app and the
 * recent projects. Right: a dashed frame with the "Open folder" button (the one main action) that also
 * takes a dragged folder; the teal piece of the logo sits on its corner. Everything rises in once
 * (360 ms, 60 ms apart, the `enter` class and its `--i` index); the piece drops in last.
 * @returns The start screen.
 */
export const WelcomeView = ({ isLoading, onLoadDirectory, onOpenRecent, onDropFolder }: WelcomeViewProps) => {
  const { t } = useTranslation()
  const showSettings = useSettingsDialog(s => s.show)
  const [over, setOver] = useState(false)
  // A touch screen cannot drag a folder in: the frame is then a plain solid container and the hint is gone.
  const canDrop = !useMediaQuery("(pointer: coarse) and (hover: none)")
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
    <div data-launcher className="flex min-h-full flex-col px-4 max-md:pb-20">
      {/* The block sits in the middle of the screen, at most 1000 px wide; the footer (4 rem tall) is pinned to the bottom. The top padding adds the footer's height
          so the block's centre is the centre of the whole screen under the top bar. */}
      <div className="@container mx-auto flex w-full max-w-[1000px] flex-1 items-center pt-[calc(1.5rem+4rem)] pb-6">
        <div className="grid w-full grid-cols-1 gap-6 @min-[800px]:grid-cols-2 @min-[800px]:gap-x-12">
          {/* Left column (it dissolves into the grid in one column, where the frame sits between its two
              blocks). The logo is decorative: the top bar carries the page's "NATA" heading. */}
          <div className="contents @min-[800px]:col-start-1 @min-[800px]:row-start-1 @min-[800px]:flex @min-[800px]:min-w-0 @min-[800px]:flex-col @min-[800px]:justify-center @min-[800px]:gap-8">
            <div className="order-1 flex flex-col gap-4">
              <div aria-hidden className="enter flex items-center gap-3" style={index(0)}>
                <NataMark className="size-10 text-brand-ink dark:text-brand-paper" />
                <NataWordmark className="h-5 w-auto text-brand-ink dark:text-brand-paper" />
              </div>
              <div className="flex flex-col gap-3">
                <h2
                  className="enter text-2xl leading-8 font-semibold tracking-[-0.01em] @min-[800px]:text-[28px]"
                  style={index(1)}
                >
                  {t("welcome.title")}
                </h2>
                <p className="enter max-w-[44ch] text-sm text-muted-foreground" style={index(2)}>
                  {t("welcome.description")}
                </p>
              </div>
            </div>
            <div className="enter order-3 min-w-0 empty:hidden" style={index(4)}>
              <RecentProjects disabled={isLoading} onOpen={onOpenRecent} />
            </div>
          </div>

          {/* The frame is not a button (no button inside a button): the button is the focusable action, and
              pressing the frame around it runs the same action. */}
          <div
            data-over={over}
            style={index(3)}
            onClick={() => !isLoading && onLoadDirectory()}
            onDragEnter={e => {
              e.preventDefault()
              setOver(true)
            }}
            onDragOver={e => e.preventDefault()}
            onDragLeave={() => setOver(false)}
            onDrop={onDrop}
            className={cn(
              "enter launcher-drop relative order-2 flex cursor-pointer flex-col items-center justify-center gap-4 rounded-[28px] border bg-surface px-4 pt-14 pb-6 text-center transition-colors duration-(--dur-fast) ease-(--ease-out) hover:bg-surface-raised data-[over=true]:border-solid data-[over=true]:border-accent-strong data-[over=true]:bg-accent-soft @min-[800px]:order-none @min-[800px]:col-start-2 @min-[800px]:row-start-1 @min-[800px]:min-h-80 @min-[800px]:px-6 @min-[800px]:py-8",
              canDrop ? "border-dashed border-border-strong" : "border-border"
            )}
          >
            <span
              aria-hidden
              className="hidden size-16 place-items-center rounded-[20px] bg-surface-hover @min-[800px]:grid"
            >
              <FolderOpen className="size-7" />
            </span>
            <Button
              variant="flat"
              color="accent"
              size="large"
              prependIcon={<FolderOpen />}
              loading={isLoading}
              disabled={isLoading}
              aria-describedby={canDrop ? "welcome-drop-hint" : undefined}
              className="max-sm:w-full"
              onClick={e => {
                e.stopPropagation()
                onLoadDirectory()
              }}
            >
              {isLoading ? t("welcome.ctaLoading") : t("welcome.cta")}
            </Button>
            {canDrop && (
              <span
                id="welcome-drop-hint"
                className="max-w-[32ch] text-[13px] leading-[18px] text-muted-foreground"
              >
                {over ? t("welcome.dropOver") : t("welcome.dropHint")}
              </span>
            )}
          </div>
        </div>
      </div>

      <footer
        className="enter flex h-16 shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center"
        style={index(5)}
      >
        <p className="text-xs text-muted-foreground">{t("welcome.requirement")}</p>
        <button
          type="button"
          onClick={() => showSettings("about")}
          className="rounded-sm text-xs text-muted-foreground transition-colors duration-(--dur-fast) hover:text-foreground"
        >
          {t("welcome.about")}
        </button>
        <p className="text-xs text-muted-foreground tabular-nums">{t("welcome.version", { version })}</p>
      </footer>
    </div>
  )
}
