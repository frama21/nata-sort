import type { NoticeParams } from "../types/index.ts"

/** A failure the UI shows to the user: the engine throws this instead of an error with translated text. */
export class CoreError extends Error {
  readonly code: string
  readonly params: NoticeParams | undefined

  /**
   * @param code - The i18n key of the message.
   * @param params - Values for the message text.
   */
  constructor(code: string, params?: NoticeParams) {
    super(code)
    this.name = "CoreError"
    this.code = code
    this.params = params
  }
}
