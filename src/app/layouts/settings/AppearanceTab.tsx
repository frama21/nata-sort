import { useRef, type KeyboardEvent, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Check, Moon, Sun } from "lucide-react"

import { SegmentedControl } from "@/shared/components/ui/segmented-control"
import { Select } from "@/shared/components/ui/select"
import { Switch } from "@/shared/components/ui/switch"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"
import { useShortcutHints } from "@/shared/stores/shortcut-hints.store"
import { useTheme } from "../../providers"
import type { Accent } from "../../providers/ThemeProvider"

// Language names are shown in their own language so they stay recognizable after a wrong switch.
const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "id", label: "Bahasa Indonesia" }
] as const

// The accent is one of the three suite logo colours; each swatch is that logo colour.
const ACCENTS: { value: Accent; swatch: string; labelKey: string }[] = [
  { value: "nata", swatch: "bg-(--nata-accent)", labelKey: "settings.accentNata" },
  { value: "rona", swatch: "bg-(--rona-accent)", labelKey: "settings.accentRona" },
  { value: "kala", swatch: "bg-(--kala-accent)", labelKey: "settings.accentKala" }
]

/** A setting: name and hint on the left, the control on the right (or under the name when `stacked`). */
const Row = ({
  label,
  hint,
  stacked,
  children
}: {
  label: string
  hint?: string
  /** The control goes under the name; its hint then goes under the control. */
  stacked?: boolean
  children: ReactNode
}) => (
  <div
    className={
      stacked
        ? "flex flex-col items-start gap-2 border-b border-border py-3 first:pt-0 last:border-b-0"
        : "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border py-3 first:pt-0 last:border-b-0"
    }
  >
    <span className={stacked ? "flex min-w-0 flex-col gap-0.5" : "flex min-w-0 flex-1 basis-48 flex-col gap-0.5"}>
      <span className="text-sm font-medium">{label}</span>
      {hint && !stacked && <span className="text-xs text-muted-foreground">{hint}</span>}
    </span>
    {children}
    {hint && stacked && <span className="text-xs text-muted-foreground">{hint}</span>}
  </div>
)

/** Language, theme, accent color and "Reduce animations" (design-system/components/SettingsDialog). Each persists on its own (localStorage). */
export const AppearanceTab = () => {
  const { t, i18n } = useTranslation()
  const { theme, setTheme, accent, setAccent, reduceMotion, setReduceMotion } = useTheme()
  const hasKeyboard = !useMediaQuery("(pointer: coarse) and (hover: none)") // the legend is for a keyboard: hidden only on touch-only screens
  const showHints = useShortcutHints(s => s.show)
  const setShowHints = useShortcutHints(s => s.setShow)
  const language = i18n.resolvedLanguage === "id" ? "id" : "en"
  const swatches = useRef<HTMLDivElement>(null)

  // Arrow keys move the choice and the focus (radio group pattern).
  const onSwatchKey = (e: KeyboardEvent) => {
    const i = ACCENTS.findIndex(a => a.value === accent)
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0
    if (!step) return
    e.preventDefault()
    const n = (i + step + ACCENTS.length) % ACCENTS.length
    setAccent(ACCENTS[n].value)
    swatches.current?.querySelectorAll("button")[n]?.focus()
  }

  return (
    <div>
      <Row label={t("settings.language")} hint={t("settings.languageHint")}>
        <Select
          label={t("settings.language")}
          value={language}
          options={[...LANGUAGES]}
          onValueChange={lng => void i18n.changeLanguage(lng)}
        />
      </Row>
      <Row stacked label={t("settings.theme")}>
        <SegmentedControl
          label={t("settings.theme")}
          value={theme}
          options={[
            {
              value: "light",
              label: (
                <>
                  <Sun aria-hidden className="size-4" />
                  {t("settings.themeLight")}
                </>
              )
            },
            {
              value: "dark",
              label: (
                <>
                  <Moon aria-hidden className="size-4" />
                  {t("settings.themeDark")}
                </>
              )
            }
          ]}
          onValueChange={setTheme}
        />
      </Row>
      <Row stacked label={t("settings.accent")} hint={t("settings.accentHint")}>
        <div
          ref={swatches}
          role="radiogroup"
          aria-label={t("settings.accent")}
          onKeyDown={onSwatchKey}
          className="flex gap-3"
        >
          {ACCENTS.map(a => {
            const on = a.value === accent
            return (
              <button
                key={a.value}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={t(a.labelKey)}
                title={t(a.labelKey)}
                tabIndex={on ? 0 : -1}
                onClick={() => setAccent(a.value)}
                className={`grid size-7 place-items-center rounded-full pointer-coarse:size-11 ${a.swatch} text-brand-ink outline-none ${
                  on ? "shadow-[0_0_0_2px_var(--surface-2),0_0_0_4px_var(--fg)]" : ""
                }`}
              >
                {on && <Check aria-hidden className="size-4" />}
              </button>
            )
          })}
        </div>
      </Row>
      <Row label={t("settings.reduceMotion")} hint={t("settings.reduceMotionHint")}>
        <Switch checked={reduceMotion} onCheckedChange={setReduceMotion} aria-label={t("settings.reduceMotion")} />
      </Row>
      {hasKeyboard && (
        <Row label={t("settings.shortcutHints")}>
          <Switch
            checked={showHints}
            onCheckedChange={checked => setShowHints(checked)}
            aria-label={t("settings.shortcutHints")}
          />
        </Row>
      )}
    </div>
  )
}
