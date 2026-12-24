// The browser's side of the engine's ports (the adapter, "Aksi app" in nata-arsitektur-headless.html): what only the
// browser can give, handed to the engine once at start with `configureCore`.
import { decodeJxlInPlatform } from "@/core/media"
import { configureCore, type KeyValuePort } from "@/core/ports"
import { browserDecoder } from "./decoder"
import { browserRecents } from "./recents"

/** localStorage as the key-value port. It is looked up at each call, so a blocked or replaced storage is seen. */
const localKeyValue: KeyValuePort = {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: key => localStorage.removeItem(key)
}

/**
 * Asks the browser whether it shows JPEG XL; if not (most phones, Chrome before 155), NATA's own decoder is used. A
 * browser without `ImageDecoder` is Safari, which shows it.
 */
const checkJxl = (): void => {
  if (typeof ImageDecoder !== "function") return
  void ImageDecoder.isTypeSupported("image/jxl").then(supported => supported || decodeJxlInPlatform())
}

/**
 * Gives the engine the browser's ports. Call it before the first render.
 */
export const installBrowserPlatform = (): void => {
  configureCore({ keyValue: localKeyValue, recents: browserRecents, decoder: browserDecoder })
  checkJxl()
}
