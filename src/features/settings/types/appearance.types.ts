import type { Accent } from "@/shared/components/theme-provider"

/** One accent swatch: the accent, its background class and the key of its name. */
export interface AccentOption {
  value: Accent
  swatch: string
  labelKey: string
}
