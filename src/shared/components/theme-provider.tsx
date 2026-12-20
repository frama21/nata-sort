import { createContext, useContext, useEffect, useMemo, useState } from "react"

/** The suite has two themes and no "follow the system" option. */
type Theme = "dark" | "light"

/** The accent colours on offer: the three suite logo colours. Teal is NATA's own and the default. */
export type Accent = "nata" | "rona" | "kala"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
}

type ThemeProviderState = {
  theme: Theme
  setTheme: (theme: Theme) => void
  accent: Accent
  setAccent: (accent: Accent) => void
  /** "Reduce motion" is an app setting (not the OS one): slides and scales stop, fades stay. */
  reduceMotion: boolean
  setReduceMotion: (reduce: boolean) => void
}

// Default is `undefined` so `useTheme()` can detect (and throw on) usage
// outside a <ThemeProvider>.
const ThemeProviderContext = createContext<ThemeProviderState | undefined>(undefined)

/** Stored value if valid, otherwise the default (a stored "system" from older versions counts as the default). */
const readTheme = (key: string, fallback: Theme): Theme => {
  try {
    const stored = localStorage.getItem(key)
    return stored === "dark" || stored === "light" ? stored : fallback
  } catch {
    return fallback
  }
}

const readAccent = (key: string): Accent => {
  try {
    const stored = localStorage.getItem(key)
    return stored === "rona" || stored === "kala" ? stored : "nata"
  } catch {
    return "nata"
  }
}

const readReduceMotion = (key: string): boolean => {
  try {
    return localStorage.getItem(key) === "true"
  } catch {
    return false
  }
}

const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage unavailable: the choice still applies for this session.
  }
}

export const ThemeProvider = ({
  children,
  defaultTheme = "dark",
  storageKey = "nata-sort-theme"
}: ThemeProviderProps) => {
  const prefix = storageKey.replace(/-theme$/, "")
  const motionKey = `${prefix}-reduce-motion`
  const accentKey = `${prefix}-accent`
  const [theme, setTheme] = useState<Theme>(() => readTheme(storageKey, defaultTheme))
  const [accent, setAccent] = useState<Accent>(() => readAccent(accentKey))
  const [reduceMotion, setReduceMotion] = useState(() => readReduceMotion(motionKey))

  // src/app/theme-init.ts sets the same attributes before first paint; this keeps them in step afterwards.
  useEffect(() => {
    const root = window.document.documentElement
    root.dataset.theme = theme
    // The browser chrome follows the top bar: --surface-1 of the theme now in force.
    const surface = getComputedStyle(root).getPropertyValue("--surface-1").trim()
    if (surface) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", surface)
  }, [theme])

  useEffect(() => {
    window.document.documentElement.dataset.accent = accent
  }, [accent])

  useEffect(() => {
    const root = window.document.documentElement
    if (reduceMotion) root.dataset.reduceMotion = "true"
    else delete root.dataset.reduceMotion
  }, [reduceMotion])

  const value = useMemo(
    () => ({
      theme,
      setTheme: (next: Theme) => {
        store(storageKey, next)
        setTheme(next)
      },
      accent,
      setAccent: (next: Accent) => {
        store(accentKey, next)
        setAccent(next)
      },
      reduceMotion,
      setReduceMotion: (reduce: boolean) => {
        store(motionKey, String(reduce))
        setReduceMotion(reduce)
      }
    }),
    [theme, accent, reduceMotion, storageKey, accentKey, motionKey]
  )

  return <ThemeProviderContext.Provider value={value}>{children}</ThemeProviderContext.Provider>
}

// oxlint-disable-next-line react/only-export-components
export const useTheme = () => {
  const context = useContext(ThemeProviderContext)

  if (context === undefined) throw new Error("useTheme must be used within a ThemeProvider")

  return context
}
