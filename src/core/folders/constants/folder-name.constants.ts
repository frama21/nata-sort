// Reserved DOS/Windows device names (case-insensitive, with or without a
// trailing extension), e.g. CON, PRN, AUX, NUL, COM1-9, LPT1-9.
export const RESERVED_WINDOWS_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i

// Path separators + the Windows-reserved punctuation. Spaces and hyphens are
// intentionally allowed. ASCII control characters are checked separately (see
// hasControlChar) to keep raw control bytes out of the source file.
export const ILLEGAL_NAME_CHARS = /[\\/:*?"<>|]/

/** The longest folder name accepted. */
export const MAX_NAME_LENGTH = 200
