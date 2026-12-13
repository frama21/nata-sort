import i18n, { type Resource } from "i18next"
import { initReactI18next } from "react-i18next"
import LanguageDetector from "i18next-browser-languagedetector"

import { i18nConfig } from "@/app/config"

/**
 * Every `locales/<lang>.json` under `src/`, next to the code that uses its strings. Adding a
 * folder or a language needs no registration here: the file name is the language.
 */
const files = import.meta.glob<Record<string, string>>("/src/**/locales/*.json", {
  eager: true,
  import: "default"
})

const resources: Resource = {}
for (const [path, table] of Object.entries(files)) {
  const lang = path.slice(path.lastIndexOf("/") + 1, -".json".length)
  resources[lang] ??= { translation: {} }
  Object.assign(resources[lang].translation, table)
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({ ...i18nConfig, resources })

export default i18n
