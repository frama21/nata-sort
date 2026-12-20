import { INLINE_MARKUP } from "../constants"

/**
 * Splits a text at `code`, **bold** and [links](url), each part with a key that does not depend on its index.
 * @param text The text with its markup.
 * @returns The parts in order; the key is where the part starts and how long it is.
 */
export const inlineParts = (text: string) => {
  let offset = 0
  return text.split(INLINE_MARKUP).map(part => {
    const key = `${offset}-${part.length}`
    offset += part.length
    return { key, part }
  })
}
