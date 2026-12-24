import { LEFT_OUT_NAMED, QUIET_EXTENSIONS } from "../constants/index.ts"

/**
 * What to say about the files a scan did not take: hidden files and the usual companions of photos do not count.
 * @param names - Names of the unsupported files.
 * @returns How many are worth telling and their most common extensions, or null when there is nothing to tell.
 */
export const summarizeLeftOut = (names: readonly string[]): { count: number; extensions: string } | null => {
  const found = new Map<string, number>()
  let count = 0
  for (const name of names) {
    const dot = name.lastIndexOf(".")
    // No extension (-1) and a hidden file without one (0) are left alone, like every hidden file.
    if (name.startsWith(".") || dot < 0) continue
    const extension = name.slice(dot).toLowerCase()
    if (QUIET_EXTENSIONS.has(extension)) continue
    found.set(extension, (found.get(extension) ?? 0) + 1)
    count++
  }
  if (count === 0) return null
  const common = [...found].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, LEFT_OUT_NAMED)
  return { count, extensions: common.map(([extension]) => extension).join(", ") }
}
