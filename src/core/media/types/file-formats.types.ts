/** One family of file formats NATA knows: its extensions, how it is shown, and whether the browser can preview it. */
export interface FileFormatConfig {
  extensions: string[]
  mimeTypes?: string[]
  label: string
  category: "standard" | "raw" | "vector" | "video" | "other"
  previewable: boolean
}
