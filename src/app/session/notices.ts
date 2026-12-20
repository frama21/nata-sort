// "Aksi app": the engine says things with a code; this is where they become words and toasts. The code is the i18n
// key, so the translations stay where they are.
import { t } from "i18next"

import { CoreError, type Notice, type NoticeParams } from "@/core/ports"
import { addStatus, clearStatus } from "@/shared/stores/status.store"

const say = (code: string, params?: NoticeParams): string => {
  if (!params) return t(code)
  const values = { ...params }
  // A reserved key names its action by an i18n key of its own, translated first.
  if (code === "shortcut.reservedUsed" && typeof values.action === "string") values.action = t(values.action)
  return t(code, values)
}

/**
 * Shows a notice the engine raised: a toast or an activity message in the user's language, or the end of a busy
 * state.
 * @param notice - What the engine said.
 */
export const showNotice = (notice: Notice): void => {
  if (notice.kind === "clear") {
    clearStatus()
    return
  }
  addStatus({ type: notice.kind, message: say(notice.code, notice.params), icon: notice.icon })
}

/**
 * The text of a failure for the user: the translated message of an engine error, else the error's own message.
 * @param error - What was thrown.
 * @returns The text.
 */
export const errorText = (error: unknown): string => {
  if (error instanceof CoreError) return say(error.code, error.params)
  return error instanceof Error ? error.message : String(error)
}
