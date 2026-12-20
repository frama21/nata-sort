import type { PhotoFile } from "@/core/project"

export interface MetadataPanelProps {
  photo: PhotoFile | null
}

export interface MetadataRow {
  label: string
  value: string
  /** Shows a pulsing bar instead of the value while an async pass (RAW dimensions) is resolving. */
  pending?: boolean
}

export interface MetadataGroup {
  title: string
  rows: MetadataRow[]
}
