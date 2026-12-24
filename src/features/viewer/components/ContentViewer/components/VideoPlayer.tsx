import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { useTranslation } from "react-i18next"
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Pause, Play, Volume1, VolumeX } from "lucide-react"

import { codecName } from "@/core/media"
import { formatDuration } from "@/features/media"
import { Button } from "@/shared/components/ui/button"
import { Slider } from "@/shared/components/ui/slider"
import { Spinner } from "@/shared/components/ui/spinner"
import { cn } from "@/shared/lib/utils"
import { SEEK_STEP, VOLUME_STEP } from "../constants"
import { useVideoPlayer } from "../hooks"
import type { VideoPlayerProps } from "../types"

const clockText = (seconds: number) => (seconds >= 1 ? formatDuration(Math.floor(seconds)) : "0:00")

/**
 * The app's own player, for a video this browser cannot play: the picture on a canvas with play, seek, volume and
 * full screen, laid out as design-system/components/Transport. Space and the arrows act on the video while it has the focus, as
 * on the browser's controls; every other key reaches the sorter.
 * @returns The player.
 */
export const VideoPlayer = ({ file, raised, onFail }: VideoPlayerProps) => {
  const { t } = useTranslation()
  const boxRef = useRef<HTMLDivElement | null>(null)
  const video = useVideoPlayer(file, onFail)
  const [fullscreen, setFullscreen] = useState(false)
  const { status, playing, time, duration, soundUnsupported } = video.state
  const loading = status !== "ready"
  const silent = video.muted || video.volume === 0 || Boolean(soundUnsupported)
  const total = formatDuration(duration || undefined)

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === boxRef.current)
    document.addEventListener("fullscreenchange", onChange)
    return () => document.removeEventListener("fullscreenchange", onChange)
  }, [])

  const toggleFullscreen = () =>
    void (fullscreen ? document.exitFullscreen() : boxRef.current?.requestFullscreen())?.catch(() => {})

  const focusBox = () => boxRef.current?.focus({ preventScroll: true })

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const tag = (e.target as HTMLElement).tagName
    // A button takes Space itself; the sorter must not also step to the next photo.
    if (e.key === " " && tag === "BUTTON") return e.stopPropagation()
    if (tag === "INPUT" && e.key !== " ") return
    const actions: Record<string, () => void> = {
      " ": video.toggle,
      ArrowLeft: () => video.seek(time - SEEK_STEP),
      ArrowRight: () => video.seek(time + SEEK_STEP),
      ArrowUp: () => video.changeVolume(video.volume + VOLUME_STEP),
      ArrowDown: () => video.changeVolume(video.volume - VOLUME_STEP)
    }
    const action = actions[e.key]
    if (!action) return
    e.preventDefault()
    action()
  }

  return (
    <div
      ref={boxRef}
      role="group"
      aria-label={t("viewer.videoPlayer")}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className={cn("flex h-full min-h-0 w-full flex-col bg-canvas", raised && !fullscreen && "pb-24")}
    >
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        <canvas // NOSONAR: a pointer shortcut; the play button does the same for the keyboard
          ref={video.canvasRef}
          className="absolute inset-0 h-full w-full object-contain"
          aria-hidden
          onClick={() => {
            focusBox()
            video.toggle()
          }}
        />
        {loading && <Spinner className="relative size-8 opacity-70" />}
      </div>

      {soundUnsupported && (
        <p role="status" className="shrink-0 px-3 text-center text-[13px] text-muted-foreground">
          {t("viewer.soundUnsupported", { codec: codecName(soundUnsupported) })}
        </p>
      )}

      {/* design-system/components/Transport */}
      <div className="@container shrink-0">
        <div className="flex px-3">
          <Slider
            aria-label={t("viewer.seek")}
            aria-valuetext={clockText(time)}
            max={duration || 1}
            step="any"
            value={duration ? time : 0}
            disabled={loading || !duration}
            onChange={e => video.seek(Number(e.target.value))}
            onPointerUp={focusBox}
          />
        </div>
        <div className="grid h-12 grid-cols-[1fr_auto_1fr] items-center px-3">
          <span className="text-[13px] leading-5 whitespace-nowrap text-muted-foreground tabular-nums">
            <span className="inline-block text-foreground" style={{ minWidth: `${total.length}ch` }}>
              {clockText(time)}
            </span>{" "}
            / {total}
          </span>
          <div className="flex items-center gap-1">
            <Button
              icon
              variant="text"
              className="max-[479px]:hidden"
              label={t("viewer.prevFrame")}
              disabled={loading}
              onClick={() => video.step(-1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              icon
              variant="tonal"
              label={t(playing ? "viewer.pause" : "viewer.play")}
              disabled={loading}
              onClick={video.toggle}
            >
              {playing ? <Pause /> : <Play />}
            </Button>
            <Button
              icon
              variant="text"
              className="max-[479px]:hidden"
              label={t("viewer.nextFrame")}
              disabled={loading}
              onClick={() => video.step(1)}
            >
              <ChevronRight />
            </Button>
          </div>
          <div className="flex items-center gap-1 justify-self-end">
            <Button
              icon
              variant="text"
              label={t(silent ? "viewer.unmute" : "viewer.mute")}
              disabled={Boolean(soundUnsupported)}
              onClick={video.toggleMute}
            >
              {silent ? <VolumeX /> : <Volume1 />}
            </Button>
            <Slider
              className="w-20 @max-[520px]:hidden"
              aria-label={t("viewer.volume")}
              max={1}
              step={0.05}
              value={video.muted || soundUnsupported ? 0 : video.volume}
              disabled={Boolean(soundUnsupported)}
              onChange={e => video.changeVolume(Number(e.target.value))}
              onPointerUp={focusBox}
            />
            {document.fullscreenEnabled !== false && (
              <Button
                icon
                variant="text"
                label={t(fullscreen ? "viewer.exitFullscreen" : "viewer.fullscreen")}
                onClick={toggleFullscreen}
              >
                {fullscreen ? <Minimize2 /> : <Maximize2 />}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
