import { t } from "i18next"

import type { NoticeParams } from "@/core/ports"

/**
 * The text of a failed validation (folder name or shortcut) in the UI language: the engine returns a code and values,
 * this is where they become words. A reserved key names its action by an i18n key of its own, translated first.
 * @param failure - The `{ code, params }` of the failed check.
 * @param failure.code - The i18n key of the message.
 * @param failure.params - Values for the message.
 * @returns The message.
 */
export const validationText = (failure: { code: string; params?: NoticeParams }): string => {
  const params = { ...failure.params }
  if (failure.code === "shortcut.reservedUsed" && typeof params.action === "string")
    params.action = t(params.action)
  return t(failure.code, params)
}
