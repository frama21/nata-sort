import { useTranslation } from "react-i18next"
import { AlertCircle, FileImage, RefreshCw } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { EmptyState } from "@/shared/components/ui/empty-state"
import { Spinner } from "@/shared/components/ui/spinner"
import type { ViewerMediaProps } from "../types"
import { ZoomStage } from "./ZoomStage"

/** The skeleton shown while a RAW's preview is being decoded. */
const DecodingRaw = () => {
  const { t } = useTranslation()
  return (
    <div className="skeleton relative flex h-full w-full items-center justify-center rounded-none">
      <div className="flex flex-col items-center gap-3 text-center">
        <Spinner className="size-6 text-muted-foreground" />
        <div>
          <p className="text-sm font-semibold">{t("viewer.decodingRaw")}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{t("viewer.decodingRawHint")}</p>
        </div>
      </div>
    </div>
  )
}

/**
 * What fills the viewer's image area: the load error, the video, the zoomable photo, the RAW decoding skeleton, or
 * the "no preview" message, in that order of precedence.
 * @returns The content of the image area.
 */
export const ViewerMedia = ({ photo, load, zoom, loupe, imgRef, lift, onRetryRaw }: ViewerMediaProps) => {
  const { t } = useTranslation()
  const { hasPreview, isRaw, isVideo, rawPending, held, placeholder } = load

  if (hasPreview && load.loadFailed)
    return (
      <EmptyState
        role="alert"
        className="h-full"
        icon={<AlertCircle />}
        title={t("viewer.loadFailed")}
        action={
          !isRaw && (
            <Button onClick={load.retryLoad}>
              <RefreshCw />
              {t("common.retry")}
            </Button>
          )
        }
      >
        {t("viewer.loadFailedHint")}
      </EmptyState>
    )

  if (hasPreview && isVideo)
    return (
      <video // NOSONAR: the videos are the user's own local files; they carry no caption track to point a <track> at
        key={photo.key}
        src={load.displayUrl!}
        className="max-h-full w-full object-contain"
        controls
        onError={load.onVideoError}
      />
    )

  if (hasPreview || ((held || placeholder) && rawPending))
    return <ZoomStage photo={photo} load={load} zoom={zoom} loupe={loupe} imgRef={imgRef} lift={lift} />

  if (rawPending) return <DecodingRaw />

  return (
    <EmptyState
      className="h-full"
      icon={<FileImage />}
      title={photo.format.label}
      action={
        isRaw && (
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
