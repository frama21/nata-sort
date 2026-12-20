import { useRef, type KeyboardEvent } from "react"
import { useTranslation } from "react-i18next"
import { Moon, Sun } from "lucide-react"

import { useTheme } from "@/shared/components/theme-provider"
import { SegmentedControl } from "@/shared/components/ui/segmented-control"
import { Select } from "@/shared/components/ui/select"
import { Switch } from "@/shared/components/ui/switch"
import { SwatchRadio } from "@/shared/components/ui/swatch-radio"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"
import { useShortcutHints } from "@/shared/stores/shortcut-hints.store"
import { ACCENTS, ARROW_STEP, LANGUAGES } from "../constants"
import { SettingRow } from "./SettingRow"

/**
 * Language, theme, accent color and "Reduce animations" (design-system/components/SettingsDialog). Each persists on its own (localStorage).
 * @returns The tab's content.
 */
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
    const step = ARROW_STEP.get(e.key)
    if (!step) return
    e.preventDefault()
    const n = (i + step + ACCENTS.length) % ACCENTS.length
    setAccent(ACCENTS[n].value)
    swatches.current?.querySelectorAll("button")[n]?.focus()
  }

  return (
    <div>
      <SettingRow label={t("settings.language")} hint={t("settings.languageHint")}>
        <Select
          label={t("settings.language")}
          value={language}
          options={[...LANGUAGES]}
          onValueChange={lng => void i18n.changeLanguage(lng)}
        />
      </SettingRow>
      <SettingRow stacked label={t("settings.theme")}>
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
      </SettingRow>
      <SettingRow stacked label={t("settings.accent")} hint={t("settings.accentHint")}>
        {/* The radios hold the focus (roving tabindex); the group itself is not a tab stop. */}
        <div // NOSONAR: a radiogroup is a container, its radios are the focusable parts
          ref={swatches}
          role="radiogroup"
          aria-label={t("settings.accent")}
          onKeyDown={onSwatchKey}
          className="flex gap-3"
        >
          {ACCENTS.map(a => {
            const on = a.value === accent
            return (
              <SwatchRadio
                key={a.value}
                size="md"
                selected={on}
                aria-label={t(a.labelKey)}
                onClick={() => setAccent(a.value)}
                className={a.swatch}
              />
            )
          })}
        </div>
      </SettingRow>
      <SettingRow label={t("settings.reduceMotion")} hint={t("settings.reduceMotionHint")}>
        <Switch checked={reduceMotion} onCheckedChange={setReduceMotion} aria-label={t("settings.reduceMotion")} />
      </SettingRow>
      {hasKeyboard && (
        <SettingRow label={t("settings.shortcutHints")}>
          <Switch
            checked={showHints}
            onCheckedChange={checked => setShowHints(checked)}
            aria-label={t("settings.shortcutHints")}
          />
        </SettingRow>
      )}
    </div>
  )
}
