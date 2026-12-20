import { FlagCheckIcon, FlagOutlineIcon, FlagXIcon } from "@/shared/components/ui/flag-icons"

export const CHIP =
  "focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 text-[13px] whitespace-nowrap transition-colors duration-(--dur-fast) ease-(--ease-out) pointer-coarse:h-10"

/** The icon boxes of the menu span its width, their buttons spread evenly: every row ends at the same edge. */
export const SPREAD = "w-full justify-around px-2"

/** The flag filter options: Picked, No flag, Rejected, left to right (as in the catalog panel). */
export const FLAG_OPTIONS = [
  ["pick", FlagCheckIcon],
  ["none", FlagOutlineIcon],
  ["reject", FlagXIcon]
] as const
