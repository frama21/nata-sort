import { FlagCheckIcon, FlagOutlineIcon, FlagXIcon } from "@/shared/components/ui/flag-icons"

/** Picked, No flag, Rejected: left to right, with the same icons everywhere. */
export const FLAGS = [
  { value: "pick", Icon: FlagCheckIcon, name: "catalog.pick", kbd: "P" },
  { value: "none", Icon: FlagOutlineIcon, name: "catalog.flagNone", kbd: undefined },
  { value: "reject", Icon: FlagXIcon, name: "catalog.reject", kbd: "X" }
] as const
