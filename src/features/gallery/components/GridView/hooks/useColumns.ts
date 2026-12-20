import { useMediaQuery } from "@/shared/lib/useMediaQuery"

/**
 * Columns by viewport width (design-system MediaThumbnail, NATA grid): few, so every picture is big enough to judge
 * (about 130 px or more), and all cells the same size.
 * @returns The number of columns.
 */
export const useColumns = (): number => {
  const xl = useMediaQuery("(min-width: 1280px)")
  const md = useMediaQuery("(min-width: 768px)")
  const sm = useMediaQuery("(min-width: 640px)")
  if (xl) return 5
  if (md) return 4
  return sm ? 3 : 2
}
