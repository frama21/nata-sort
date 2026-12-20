import { MetadataPanel, OperationLog, Stats } from "@/features/inspector"

import type { InfoPanelProps } from "../types"

/**
 * The details of the current photo, the log of operations and the sorting statistics.
 * @returns The panel's content.
 */
export const InfoPanel = ({ fs, model }: InfoPanelProps) => (
  <>
    <MetadataPanel photo={model.currentPhoto} />
    <OperationLog operations={fs.operations} />
    <Stats totalPhotos={model.totalPhotos} sortedCount={model.sortedCount} stats={fs.getOperationStats()} />
  </>
)
