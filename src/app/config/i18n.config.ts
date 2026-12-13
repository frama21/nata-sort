import type { InitOptions } from "i18next"

/**
 * i18next options. English is the default/fallback. Keys are flat and dot-namespaced, so
 * `keySeparator`/`nsSeparator` are disabled to keep dots literal, and interpolation uses single
 * braces (`{name}`) to match the tables. Resources are added by `src/app/i18n`.
 */
export const i18nConfig = {
  fallbackLng: "en",
  supportedLngs: ["en", "id"],
  load: "languageOnly",
  keySeparator: false,
  nsSeparator: false,
  detection: {
    // Only remember an explicit choice — no browser-language guessing, so a
    // first-time visitor always starts in English (the fallback).
    order: ["localStorage"],
    lookupLocalStorage: "lumen-storage",
    caches: ["localStorage"]
  },
  interpolation: {
    escapeValue: false, // React already escapes
    prefix: "{",
    suffix: "}"
  }
} satisfies InitOptions
