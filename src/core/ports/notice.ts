// What the engine says without words: a notice with a code, and a failure with a code. The adapter turns them
// into text and toasts (it owns the translations); `code` is the i18n key the UI already has.

/** How a notice is shown: a message, a busy state that a later `clear` ends, or the end of that busy state. */
export type NoticeKind = "info" | "success" | "error" | "loading" | "clear"

/** Values a message may put into its text. */
export type NoticeParams = Readonly<Record<string, string | number>>

/** One thing the user should be told. */
export interface Notice {
  readonly kind: NoticeKind
  /** The i18n key of the message, e.g. `toast.dbNewer`. Empty for `clear`. */
  readonly code: string
  readonly params?: NoticeParams
  /** A hint for the icon the UI shows with it. */
  readonly icon?: string
}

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
