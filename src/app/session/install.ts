// Gives the engine everything only the app knows, once at start: the browser's ports (app/platform), the words
// of its notices and the language.
import i18n from "i18next"

import { configureCore } from "@/core/ports"
import { onSavesChange } from "@/core/project"
import { useSaveStore } from "@/shared/stores/save.store"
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
  // The "Saving…" indicator still reads the save store; the engine's count feeds it until the session replaces it.
  onSavesChange(pending => useSaveStore.setState({ pending }))
}
