import { useRef, useState } from "react"
import { FileImage, Video } from "lucide-react"

import { SelectionMark } from "@/shared/components/ui/selection-mark"
import { cn } from "@/shared/lib/utils"
import { FolderDot } from "./FolderDot"
import type { PhotoFile } from "../types/sorter.types"

/** The image, with a skeleton until it paints and the format placeholder if it cannot be decoded. */
const ThumbImage = ({ src, fallback }: { src: string; fallback: React.ReactNode }) => {
  const [state, setState] = useState<"loading" | "loaded" | "error">("loading")
  if (state === "error") return <>{fallback}</>
  return (
    <>
      {state === "loading" && <span aria-hidden="true" className="skeleton absolute inset-0 rounded-none" />}
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        onLoad={() => setState("loaded")}
        onError={() => setState("error")}
        className={cn(
          "h-full w-full object-cover transition-opacity duration-(--dur-fast)",
          state === "loaded" ? "opacity-100" : "opacity-0"
        )}
      />
    </>
  )
}

/** How long a touch is held before it starts selecting. */
const LONG_PRESS_MS = 450

interface ThumbnailProps {
  photo: PhotoFile
  index: number
  isCurrent: boolean
  isSelected: boolean
  /** Sort status shown as a colored badge, or null when unsorted. */
  folderMeta: { name: string; color: string } | null
  rawPreviewUrl?: string | null
  /** "sm" for the filmstrip (72 px high, 48 px on phones), "md" for the grid. */
  size?: "sm" | "md"
  onOpen: (index: number) => void
  /**
   * The grid's model (design-system/components/MediaThumbnail): a click selects only this photo, Ctrl or ⌘
   * adds or removes it, Shift selects a range, a double click or Enter opens it, and there is no checkbox.
   * Without it (the filmstrip, design-system/components/Filmstrip) a click goes to that photo: no selecting.
   */
  onSelect?: (index: number, mode: "only" | "toggle" | "range") => void
  /** Grid only: something is selected. On a touch screen a tap then adds or removes a photo instead of opening it. */
  selectionMode?: boolean
}

/**
 * A single photo thumbnail used by both the filmstrip and the grid. Renders the
 * image (or a format placeholder for video / RAW / non-previewable), plus
 * selection and sort-status overlays. Two sibling buttons keep the DOM valid
 * and accessible: one opens the photo, one toggles selection.
 */
export const Thumbnail = ({
  photo,
  index,
  isCurrent,
  isSelected,
  folderMeta,
  rawPreviewUrl,
  size = "md",
  onOpen,
  onSelect,
  selectionMode = false
}: ThumbnailProps) => {
  const isVideo = photo.format.category === "video"
  const isRaw = photo.format.category === "raw"
  const thumbSrc = isVideo ? null : isRaw ? (rawPreviewUrl ?? null) : photo.url

  const placeholder = (
    <span className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
      {isVideo ? <Video className="size-5" /> : <FileImage className="size-5" />}
      <span className="text-xs leading-none">{photo.format.label}</span>
    </span>
  )

  const marked = isCurrent || isSelected

  // Touch (design-system/components/MediaThumbnail): a tap opens, a long press starts selecting, and while
  // something is selected a tap adds or removes. The kind of pointer is read per event, so a laptop with a
  // touch screen works both ways.
  const pointerType = useRef("mouse")
  const pressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const longPressed = useRef(false)
  const cancelPress = () => clearTimeout(pressTimer.current)
  const onPointerDown = (e: React.PointerEvent) => {
    pointerType.current = e.pointerType
    longPressed.current = false
    if (e.pointerType !== "touch" || !onSelect) return
    pressTimer.current = setTimeout(() => {
      longPressed.current = true
      onSelect(index, "toggle")
    }, LONG_PRESS_MS)
  }
  const onClick = (e: React.MouseEvent) => {
    if (!onSelect) return
    if (longPressed.current) {
      longPressed.current = false // the press that started selecting is not also a tap
      return
    }
    if (pointerType.current === "touch") {
      if (selectionMode) onSelect(index, "toggle")
      else onOpen(index)
      return
    }
    onSelect(index, e.shiftKey ? "range" : e.ctrlKey || e.metaKey ? "toggle" : "only")
  }

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-1",
        size === "sm" ? "h-18 w-27 max-sm:h-12 max-sm:w-18" : "w-full"
      )}
    >
      <div
        className={cn(
          // The picture sits on the canvas with large corners; a 1 px outline, or 2 px accent-strong when it is
          // the current or a selected one, is drawn over it (design-system/components/MediaThumbnail).
          "relative overflow-hidden bg-canvas after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:content-['']",
          size === "sm" ? "size-full rounded-md" : "aspect-[3/2] w-full rounded-lg",
          marked
            ? "after:shadow-[inset_0_0_0_2px_var(--accent-strong)]"
            : "after:shadow-[inset_0_0_0_1px_var(--border)]"
        )}
      >
        {onSelect ? (
          <button
            type="button"
            onPointerDown={onPointerDown}
            onPointerUp={cancelPress}
            onPointerLeave={cancelPress}
            onPointerCancel={cancelPress}
            onContextMenu={e => pointerType.current === "touch" && e.preventDefault()}
            onClick={onClick}
            onDoubleClick={() => pointerType.current !== "touch" && onOpen(index)}
            onKeyDown={e => {
              if (e.key === "Enter") onOpen(index)
            }}
            aria-label={photo.name}
            aria-pressed={isSelected}
            aria-current={isCurrent ? "true" : undefined}
            className="block h-full w-full cursor-pointer"
          >
            {thumbSrc ? <ThumbImage key={thumbSrc} src={thumbSrc} fallback={placeholder} /> : placeholder}
          </button>
        ) : (
          // Filmstrip item: an option of a listbox; a click or tap goes to this photo.
          <button
            type="button"
            role="option"
            aria-selected={isCurrent}
            onClick={() => onOpen(index)}
            aria-label={photo.name}
            className="block h-full w-full cursor-pointer"
          >
            {thumbSrc ? <ThumbImage key={thumbSrc} src={thumbSrc} fallback={placeholder} /> : placeholder}
          </button>
        )}

        {isSelected && <SelectionMark />}

        {/* The sort status is a dark chip at the bottom left, readable on any photo. */}
        {folderMeta && (
          <span
            className="absolute bottom-1.5 left-1.5 right-1.5 z-10 inline-flex h-5 w-fit max-w-[calc(100%-0.75rem)] items-center gap-1 rounded-md bg-brand-ink/72 px-1.5 text-xs text-brand-paper"
            title={folderMeta.name}
          >
            <FolderDot color={folderMeta.color} />
            {size === "md" && <span className="truncate">{folderMeta.name}</span>}
          </span>
        )}
      </div>
      {size === "md" && <span className="truncate text-xs leading-4 text-muted-foreground">{photo.name}</span>}
    </div>
  )
}
