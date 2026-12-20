import type { NoticeParams } from "../../../ports/index.ts"

/**
 * The result of `validateFolderName`. A rejection carries the i18n key of the reason (`code`) and its values
 * (`params`) instead of text; the caller translates them.
 */
export type NameValidation = { ok: true; name: string } | { ok: false; code: string; params?: NoticeParams }
