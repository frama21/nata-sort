/** One family of file formats NATA knows: its extensions, how it is shown, and whether the browser can preview it. */
export interface FileFormatConfig {
  extensions: string[]
  mimeTypes?: string[]
  label: string
  category: "standard" | "raw" | "vector" | "video" | "other"
  previewable: boolean
  /** The browser cannot show the file itself: the platform's decoder makes its preview and thumbnail (as for RAW). */
  decoder?: "heic" | "tiff" | "jp2" | "jxl"
}
