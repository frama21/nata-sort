import { COLOR_GRID_COLUMNS } from "../constants"

/**
 * How many circles an arrow key moves: left and right step through them, up and down jump a row.
 * @param key The `KeyboardEvent.key` value.
 * @returns The signed step, or 0 for any other key.
 */
export const arrowStep = (key: string): number => {
  if (key === "ArrowRight") return 1
  if (key === "ArrowLeft") return -1
  if (key === "ArrowDown") return COLOR_GRID_COLUMNS
  if (key === "ArrowUp") return -COLOR_GRID_COLUMNS
  return 0
}
