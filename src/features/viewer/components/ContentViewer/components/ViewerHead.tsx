import { useTranslation } from "react-i18next"

import { Badge } from "@/shared/components/ui/badge"
import type { ViewerHeadProps } from "../types"

/**
 * The head sits outside the canvas (design-system AppShell, "Kolom kanvas"): the file name, and its sort status and
 * format as badges on the right.
 */
export const ViewerHead = ({ photo, currentFolder }: ViewerHeadProps) => {
  const { t } = useTranslation()
  return (
    <div className="flex h-10 shrink-0 items-center justify-between gap-3">
      <span className="min-w-0 flex-1 truncate text-sm font-medium" title={photo.name}>
        {photo.name}
      </span>
      <div className="flex shrink-0 items-center gap-2">
        {currentFolder ? (
          <Badge key={currentFolder.name} folder={currentFolder.color} className="max-w-40">
            <span className="truncate">{currentFolder.name}</span>
          </Badge>
        ) : (
          <Badge>{t("viewer.notSorted")}</Badge>
        )}
        <Badge>{photo.format.label}</Badge>
      </div>
    </div>
  )
}
