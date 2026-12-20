import { describe, expect, it } from "bun:test"

import i18n from "@/app/i18n"

const files = import.meta.glob<Record<string, string>>("/src/**/locales/*.json", {
  eager: true,
  import: "default"
})

/** folder → language → table */
const folders: Record<string, Record<string, Record<string, string>>> = {}
for (const [path, table] of Object.entries(files)) {
  const cut = path.lastIndexOf("/")
  ;(folders[path.slice(0, cut)] ??= {})[path.slice(cut + 1, -".json".length)] = table
}

// Plural suffixes differ per language (Indonesian has no `_one`), so compare base keys.
const baseKeys = (table: Record<string, string>) =>
  new Set(Object.keys(table).map(k => k.replace(/_(zero|one|two|few|many|other)$/, "")))

describe("i18n locales", () => {
  it.each(Object.entries(folders))("%s has en and id with the same keys", (_folder, langs) => {
    expect(Object.keys(langs).sort()).toEqual(["en", "id"])
    expect(baseKeys(langs.id)).toEqual(baseKeys(langs.en))
  })

  it("defines each key in one folder only", () => {
    const owner = new Map<string, string>()
    for (const [folder, langs] of Object.entries(folders)) {
      for (const key of Object.keys(langs.en ?? {})) {
        expect(owner.get(key), `${key} is also in ${folder}`).toBeUndefined()
        owner.set(key, folder)
      }
    }
  })

  it("registers keys from every layer", () => {
    for (const key of ["error.title", "folder.title", "pwa.updateTitle"]) {
      expect(i18n.t(key, { lng: "en" })).not.toBe(key)
      expect(i18n.t(key, { lng: "id" })).not.toBe(key)
    }
  })
})
