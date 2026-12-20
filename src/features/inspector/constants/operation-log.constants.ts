import { Check, Scissors, X } from "lucide-react"

/** What the icon of a log row shows for each outcome: its label key and its glyph. */
export const OUTCOMES = {
  failed: { label: "log.failed", Icon: X },
  moved: { label: "log.moved", Icon: Scissors },
  copied: { label: "log.copied", Icon: Check }
} as const
