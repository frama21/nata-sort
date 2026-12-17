import { z } from "zod"

import { isLabelColor } from "../../src/core/project/catalog/catalog.ts"

export const projectPath = z
  .string()
  .optional()
  .describe(
    "Folder of the project on disk. Only needed when NATA is not open on that project (reads and marks only)."
  )
export const limit = z.number().int().min(1).max(1000).optional().describe("Page size, default 200")
export const offset = z.number().int().min(0).optional().describe("Items to skip")
/** What a filter may ask for: a preset, or `custom` for every photo labelled with a hex colour. */
export const label = z.enum(["red", "yellow", "green", "blue", "purple", "custom"])
/** A label to set: a preset, a canonical lowercase hex like `#14b8a6`, or `none` to clear it. */
export const labelToSet = z.string().refine(v => v === "none" || isLabelColor(v), {
  message: 'label must be red, yellow, green, blue, purple, "none", or a lowercase hex colour such as "#rrggbb"'
})
export const flagFilter = z.enum(["pick", "reject", "none"])
export const photoNames = z.array(z.string().min(1).max(255)).min(1).max(5000).describe("Photo file names")
export const folderName = z.string().min(1).max(200).describe("Name of a sort folder")

/** Which photos: explicit names, or every photo that matches a filter. */
const where = z
  .object({
    unsorted: z.boolean().optional().describe("Only photos not sorted into a folder yet"),
    folder: folderName.optional().describe("Only photos sorted into this sort folder"),
    min_rating: z.number().int().min(0).max(5).optional(),
    label: label.optional(),
    flag: flagFilter.optional()
  })
  .describe("Select photos by their marks")

export const selection = {
  photos: photoNames.optional(),
  where: where.optional()
}
