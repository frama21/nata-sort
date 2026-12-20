import type { NoticeParams } from "../../../ports/index.ts"

/**
 * The result of `validateShortcut`. A rejection carries the i18n key of the reason (`code`) and its values
 * (`params`) instead of text. For `shortcut.reservedUsed`, `params.action` is itself an i18n key (the label of the
 * app action, e.g. `reserved.pick`): the caller translates it first, then the message.
 */
export type ShortcutValidation = { ok: true; key: string } | { ok: false; code: string; params?: NoticeParams }
