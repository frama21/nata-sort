// Gives the engine everything only the app knows, once at start: the browser's ports (app/platform), the words
// of its notices and the language.
import i18n from "i18next"

import { configureCore } from "@/core/ports"
import { installBrowserPlatform } from "../platform/browser"
import { showNotice } from "./notices"
import pkg from "../../../package.json"

/**
 * Configures the engine for the browser app. Call it before the first render.
 */
export const installApp = (): void => {
  installBrowserPlatform()
  configureCore({
    notify: showNotice,
    locale: () => i18n.resolvedLanguage ?? i18n.language ?? "en",
    appVersion: pkg.version
  })
}
