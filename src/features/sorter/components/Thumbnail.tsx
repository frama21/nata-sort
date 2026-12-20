import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { Check, FileImage, Video } from "lucide-react"

import { SelectionMark } from "@/shared/components/ui/selection-mark"
import { folderPaint } from "@/shared/lib/paint"
import { cn } from "@/shared/lib/utils"
import { ThumbCatalogChips, ThumbCompactChip } from "@/shared/components/ui/catalog-marks"
import { WithTooltip } from "@/shared/components/ui/tooltip"
import { photoUrl } from "../utils/photo-url.utils"
import { useThumbUrl } from "../utils/thumb-url.utils"
import { type Marks, type PhotoFile } from "@/core/project"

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

/** How long a touch is held before it selects. */
const LONG_PRESS_MS = 450

interface ThumbnailProps {
  photo: PhotoFile
  index: number
  isCurrent: boolean
  isSelected: boolean
  /** Sort status shown as a colored badge, or null when unsorted. */
  folderMeta: { name: string; color: string } | null
  rawPreviewUrl?: string | null
  /** Rating, label and flag from the shared catalog; no data shows no chips. */
  marks?: Marks
  /** "sm" for the filmstrip (96 px high, 64 px on phones: NATA's larger items), "md" for the grid (every cell 3:2). */
  size?: "sm" | "md"
  onOpen: (index: number) => void
  /**
   * Selecting (design-system/components/MediaThumbnail, NATA exception): a click opens the photo, and the
   * check button at the top left toggles it. Shift + click selects a range and Ctrl or ⌘ + click toggles;
   * on touch a long press selects as well.
   */
  onSelect: (index: number, mode: "toggle" | "range") => void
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
  marks,
  size = "md",
  onOpen,
  onSelect
}: ThumbnailProps) => {
  const { t } = useTranslation()
  const isVideo = photo.format.category === "video"
  const isRaw = photo.format.category === "raw"
  // The grid shows a small JPEG (null while it is made, the full photo where it cannot be made). The filmstrip, next to
  // the viewer, shows the viewer's own URL: the browser decodes that photo once for both, and making thumbnails while
  // the user steps would compete with the viewer's decode.
  const small = size === "md"
  const thumb = useThumbUrl(photo, small)
  const thumbSrc = isVideo ? null : isRaw ? (rawPreviewUrl ?? null) : small ? thumb : photoUrl(photo)

  const placeholder = (
    <span className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
      {isVideo ? <Video className="size-5" /> : <FileImage className="size-5" />}
      <span className="text-xs leading-none">{photo.format.label}</span>
    </span>
  )

  const marked = isCurrent || isSelected

  // Touch: a long press selects too (an extra path next to the check button); the tap that ends it does not open.
  const pressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pointerType = useRef("mouse")
  const longPressed = useRef(false)
  const cancelPress = () => clearTimeout(pressTimer.current)
  const onPointerDown = (e: React.PointerEvent) => {
    pointerType.current = e.pointerType
    longPressed.current = false
    if (e.pointerType !== "touch") return
    pressTimer.current = setTimeout(() => {
      longPressed.current = true
      onSelect(index, "toggle")
    }, LONG_PRESS_MS)
  }
  const onClick = (e: React.MouseEvent) => {
    if (longPressed.current) {
      longPressed.current = false
      return
    }
    if (e.shiftKey) onSelect(index, "range")
    else if (e.ctrlKey || e.metaKey) onSelect(index, "toggle")
    else onOpen(index)
  }

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-1",
        size === "sm" ? "h-24 w-36 max-sm:h-16 max-sm:w-24" : "w-full"
      )}
    >
      <div
        className={cn(
          // The picture sits on the canvas with large corners; a 1 px outline, or 2 px accent-strong when it is
          // the current or a selected one, is drawn over it (design-system/components/MediaThumbnail).
          "group/thumb @container/thumb relative overflow-hidden bg-canvas after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:content-['']",
          size === "sm" ? "size-full rounded-md" : "aspect-[3/2] w-full rounded-lg",
          marked
            ? "after:shadow-[inset_0_0_0_2px_var(--accent-strong)]"
            : "after:shadow-[inset_0_0_0_1px_var(--border)]"
        )}
      >
        {/* Opens the photo; in the filmstrip it is an option of a listbox. */}
        <button
          type="button"
          role={size === "sm" ? "option" : undefined}
          aria-selected={size === "sm" ? isCurrent : undefined}
          aria-current={size === "md" && isCurrent ? "true" : undefined}
          onPointerDown={onPointerDown}
          onPointerUp={cancelPress}
          onPointerLeave={cancelPress}
          onPointerCancel={cancelPress}
          onContextMenu={e => pointerType.current === "touch" && e.preventDefault()}
          onClick={onClick}
          aria-label={photo.name}
          className="block h-full w-full cursor-pointer"
        >
          {thumbSrc ? <ThumbImage key={thumbSrc} src={thumbSrc} fallback={placeholder} /> : placeholder}
        </button>

        {isSelected && <SelectionMark />}
        {/* The check button (sibling of the open button, so the DOM stays valid): shown on hover or focus and on
            touch screens, always while selected. */}
        <WithTooltip label={t(isSelected ? "thumb.deselectTip" : "thumb.selectTip")} side="right">
          <button
            type="button"
            onClick={e => onSelect(index, e.shiftKey ? "range" : "toggle")}
            aria-label={t(isSelected ? "thumb.deselect" : "thumb.select", { name: photo.name })}
            aria-pressed={isSelected}
            className={cn(
              "absolute left-1 top-1 z-10 flex size-6 cursor-pointer items-center justify-center rounded-md border transition-opacity duration-(--dur-fast) focus-visible:opacity-100 group-hover/thumb:opacity-100 [@media(hover:none)]:opacity-100",
              isSelected
                ? "border-(--accent-strong) bg-(--accent-strong) text-brand-paper opacity-100"
                : "border-foreground/50 bg-background/70 text-foreground opacity-0"
            )}
          >
            <Check className="size-3.5" />
          </button>
        </WithTooltip>

        {/* Dark chips at the bottom left, readable on any photo: the sort status, then the catalog marks. */}
        {(folderMeta || (marks && (marks.rating > 0 || marks.colorLabel || marks.flag))) && (
          <span className="absolute bottom-1.5 left-1.5 right-1.5 z-10 flex min-w-0 flex-nowrap items-center gap-1">
            {folderMeta && (
              // The folder chip (design-system MediaThumbnail): the folder's colour as the fill, its name inside.
              <span
                className={cn(
                  "inline-flex h-5 w-fit min-w-5 items-center rounded-md px-1.5 text-xs font-medium text-on-folder",
                  folderPaint(folderMeta.color).className
                )}
                style={folderPaint(folderMeta.color).style}
                title={folderMeta.name}
              >
                {/* The name shows wherever it has room (grid and desktop filmstrip); a 48 px phone item keeps the colour. */}
                <span className="hidden truncate @min-[64px]/thumb:inline">{folderMeta.name}</span>
              </span>
            )}
            {/* One row, never over the selection mark; the compact chip when the item itself is under 120 px. */}
            {marks && (
              <>
                <span className="hidden @min-[120px]/thumb:contents">
                  <ThumbCatalogChips rating={marks.rating} label={marks.colorLabel} flag={marks.flag} />
                </span>
                <span className="contents @min-[120px]/thumb:hidden">
                  <ThumbCompactChip rating={marks.rating} label={marks.colorLabel} flag={marks.flag} />
                </span>
              </>
            )}
          </span>
        )}
      </div>
      {size === "md" && <span className="truncate text-xs leading-4 text-muted-foreground">{photo.name}</span>}
    </div>
  )
}
