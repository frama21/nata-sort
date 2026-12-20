import type { CatalogAction, LabelColor, Marks } from "@/core/catalog"

/**
 * The catalog action a color-label picker choice means. "No color" clears the label (repeats the current one); the
 * current color again does nothing (a custom hex is committed more than once).
 * @param current The label the photo has now.
 * @param value The picker's value: a color, a custom hex, or null for "No color".
 * @returns The action to apply, or null when nothing changes.
 */
export const labelAction = (current: Marks["colorLabel"], value: string | null): CatalogAction | null => {
  if (value === null) return current ? { kind: "label", value: current } : null
  return value !== current ? { kind: "label", value: value as LabelColor } : null
}
