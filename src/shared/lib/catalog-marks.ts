// Rating, color label and flag of a file in the shared catalog (design-system/components/CatalogMarks):
// the shortcut table (the keys are UI); what marks are, the toggle rules and the lazy write are in the engine.
import type { CatalogAction, LabelColor, Rating } from "@/core/catalog"
import { isInsideModal } from "@/shared/lib/modal"

/** Shift + 6..9 (purple has no key: it is chosen from a menu). */
const LABEL_BY_DIGIT: Record<string, LabelColor> = { "6": "red", "7": "yellow", "8": "green", "9": "blue" }

type KeyInfo = Pick<KeyboardEvent, "code" | "key" | "shiftKey" | "ctrlKey" | "metaKey" | "altKey">

/**
 * Maps a key press to a catalog action. Digits match `code` (`Digit1`, `Numpad1`), because with Shift `key` is a
 * symbol that differs per keyboard layout; P and X match the letter the user typed.
 * @param e The key event (or its relevant fields).
 * @returns The action, or null when the key is not a catalog shortcut.
 */
export const catalogAction = (e: KeyInfo): CatalogAction | null => {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1]
  if (digit && e.shiftKey) {
    if (digit === "0" || digit <= "5") return { kind: "rating", value: Number(digit) as Rating }
    return { kind: "label", value: LABEL_BY_DIGIT[digit] }
  }
  if (e.shiftKey) return null
  if (e.key === "p" || e.key === "P") return { kind: "flag", value: "pick" }
  if (e.key === "x" || e.key === "X") return { kind: "flag", value: "reject" }
  return null
}

/**
 * The catalog action for a key event that should act: not repeated, not already handled, not inside a modal
 * and not while typing in a field.
 * @param e The key event.
 * @returns The action, or null.
 */
export const catalogShortcut = (e: KeyboardEvent): CatalogAction | null => {
  if (e.defaultPrevented || e.repeat) return null
  const target = e.target as HTMLElement | null
  if (isInsideModal(target)) return null
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable))
    return null
  return catalogAction(e)
}
