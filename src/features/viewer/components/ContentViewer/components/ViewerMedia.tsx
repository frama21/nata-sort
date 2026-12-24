import { useTranslation } from "react-i18next"
import { AlertCircle, FileImage, RefreshCw } from "lucide-react"

import { codecName } from "@/core/media"
import { Button } from "@/shared/components/ui/button"
import { EmptyState } from "@/shared/components/ui/empty-state"
import { Spinner } from "@/shared/components/ui/spinner"
import type { ViewerMediaProps } from "../types"
import { VideoPlayer } from "./VideoPlayer"
import { ZoomStage } from "./ZoomStage"

/** The skeleton shown while a preview is being decoded; only a RAW is called one. */
const Decoding = ({ isRawFile }: { isRawFile: boolean }) => {
  const { t } = useTranslation()
  return (
    <div className="skeleton relative flex h-full w-full items-center justify-center rounded-none">
      <div className="flex flex-col items-center gap-3 text-center">
        <Spinner className="size-6 text-muted-foreground" />
        <div>
          <p className="text-sm font-semibold">{t(isRawFile ? "viewer.decodingRaw" : "viewer.decodingPreview")}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t(isRawFile ? "viewer.decodingRawHint" : "viewer.decodingPreviewHint")}
          </p>
        </div>
      </div>
    </div>
  )
}

/**
 * What fills the viewer's image area: the load error, the video, the zoomable photo, the decoding skeleton, or
 * the "no preview" message, in that order of precedence.
 * @returns The content of the image area.
 */
export const ViewerMedia = ({
  photo,
  load,
  zoom,
  loupe,
  imgRef,
  lift,
  onRetryRaw,
  rawUnsupported
}: ViewerMediaProps) => {
  const { t } = useTranslation()
  const { hasPreview, isDecoded, isVideo, rawPending, held, placeholder, videoFailure } = load
  const unsupported = videoFailure?.reason === "unsupported" ? videoFailure.codec : undefined

  // No retry: another attempt on the same device cannot go differently.
  if (videoFailure?.reason === "unsupported" || rawUnsupported)
    return (
      <EmptyState role="alert" className="h-full" icon={<AlertCircle />} title={t("viewer.unsupported")}>
        {unsupported
          ? t("viewer.unsupportedHint", { codec: codecName(unsupported) })
          : t("viewer.unsupportedPlainHint")}
      </EmptyState>
    )

  if (hasPreview && load.loadFailed)
    return (
      <EmptyState
        role="alert"
        className="h-full"
        icon={<AlertCircle />}
        title={t(isVideo ? "viewer.videoDamaged" : "viewer.loadFailed")}
        action={
          !isDecoded && (
            <Button onClick={load.retryLoad}>
              <RefreshCw />
              {t("common.retry")}
            </Button>
          )
        }
      >
        {t(isVideo ? "viewer.videoDamagedHint" : "viewer.loadFailedHint")}
      </EmptyState>
    )

  if (load.ownPlayer)
    return <VideoPlayer key={photo.key} file={photo.file} raised={Boolean(lift)} onFail={load.onPlayerFail} />

  if (hasPreview && isVideo)
    return (
      <video // NOSONAR: the videos are the user's own local files; they carry no caption track to point a <track> at
        key={photo.key}
        src={load.displayUrl!}
        className="max-h-full w-full object-contain"
        controls
        onError={load.onVideoError}
        onLoadedMetadata={load.onVideoMeta}
      />
    )

  if (hasPreview || ((held || placeholder) && rawPending))
    return <ZoomStage photo={photo} load={load} zoom={zoom} loupe={loupe} imgRef={imgRef} lift={lift} />

  if (rawPending) return <Decoding isRawFile={photo.format.category === "raw"} />

  return (
    <EmptyState
      className="h-full"
      icon={<FileImage />}
      title={photo.format.label}
      action={
        isDecoded && (
          <Button onClick={() => onRetryRaw(photo.key)}>
            <RefreshCw />
            {t("common.retry")}
          </Button>
        )
      }
    >
      {t("viewer.previewUnavailable")}
    </EmptyState>
  )
}
