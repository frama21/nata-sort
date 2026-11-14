// Bantuan khusus Storybook. Bukan bagian dari komponen; app tidak perlu menyalin ini.
import { createContext, useContext } from "react"
import type { App } from "./apps.ts"

/** App yang sedang dirender oleh decorator (kolom NATA, RONA, atau KALA). */
export const SuiteAppContext = createContext<App>("rona")

/** Pakai di `render` story untuk komponen yang punya prop `app`. */
export function useSuiteApp(): App {
  return useContext(SuiteAppContext)
}

/** README komponen sebagai deskripsi halaman Docs, tanpa judul H1 (judul sudah dari Storybook). */
export function docs(readme: string) {
  return { docs: { description: { component: readme.replace(/^#\s+.*\n+/, "") } } }
}
